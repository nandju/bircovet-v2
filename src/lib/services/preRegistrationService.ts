/**
 * Pré-inscriptions : demandes envoyées par les propriétaires depuis le lien de la clinique.
 * Rien n'entre dans les fiches sans validation : la clinique choisit client, prospect ou refus.
 */
import { phoneKey } from "../clientActivity";
import { HERD_LIKE, readPreRegCodes, speciesLine } from "../preRegistration";
import { uid } from "../format";
import type { PreRegistration } from "../types";
import { addMinimalClient } from "./quickRegisterService";
import { createFarm, type FarmInput } from "./farmsService";
import { audit, fail, must, nextCode, produce, type Service } from "./core";

export const importPreRegistrations: Service<{ text: string }, number> = (db, ctx, input) =>
  produce(db, (d) => {
    const { ok, errors } = readPreRegCodes(input.text, ctx.now);
    if (!ok.length) fail(errors[0] ?? "Aucune demande trouvée : collez le message reçu (il contient CLIVA-INSCRIPTION…).");
    d.preRegistrations ??= [];
    let added = 0;
    for (const r of ok) {
      if (d.preRegistrations.some((x) => x.id === r.id)) continue;
      const known = d.clients.find((c) => !c.isWalkIn && phoneKey(c.phone) === phoneKey(r.owner.phone));
      d.preRegistrations.unshift({ id: r.id, request: r, receivedAt: ctx.now, status: "a_traiter", knownClientId: known?.id });
      added++;
    }
    if (!added) return { message: "Cette demande est déjà dans la liste.", data: 0 };
    audit(d, ctx, { module: "Clients", action: "Pré-inscription reçue", target: ok.map((r) => r.owner.name).join(", ").slice(0, 200) });
    return { message: `${added} demande${added > 1 ? "s" : ""} d'inscription reçue${added > 1 ? "s" : ""} : à valider.`, data: added };
  });

const pending = (x: PreRegistration) => {
  if (x.status !== "a_traiter") fail("Cette demande a déjà été traitée.");
};

/** Valider en client : fiche client (ou client existant au même numéro) et une fiche par animal, « à compléter ». */
export const acceptPreRegAsClient: Service<{ id: string; useKnownClient?: boolean;verified?:boolean;matches?:Record<string,string>;farmChoice?:string;clientChoice?:string }, { clientId: string; patientIds: string[]; farmId?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const x = must((d.preRegistrations ?? []).find((p) => p.id === input.id), "Demande introuvable.");
    pending(x);
    const r = x.request;
    const day = ctx.now.slice(0, 10);
    const portal=x.id.startsWith("PRE-");
    if(portal&&!input.verified)fail("Confirmez l’identité et les coordonnées.");
    const candidates=d.clients.filter(c=>!c.isWalkIn&&c.status==="actif"&&phoneKey(c.phone)===phoneKey(r.owner.phone));
    const selected=input.clientChoice||x.knownClientId;
    if((selected&&!candidates.some(c=>c.id===selected))||(portal&&candidates.length&&!selected))fail("Vérifiez les dossiers associés au numéro avant de poursuivre.");
    const client =
      input.useKnownClient !== false && selected
        ? must(d.clients.find((c) => c.id === selected), "Client introuvable.")
        : addMinimalClient(d, ctx, { name: r.owner.name, phone: r.owner.phone, city: r.owner.city, acquisition: "Lien d'inscription" });
    if(portal&&!selected)client.commPrefs={sms:false,whatsapp:false,email:false,call:true};
    if (!selected && r.owner.email && !client.email) client.email = r.owner.email;
    const patientIds: string[] = [];
    // Animaux de compagnie : une fiche par animal. Élevage : une exploitation et un lot par espèce (dossier d'élevage).
    const pets = r.animals.filter((a) => !HERD_LIKE.has(a.species));
    const herd = r.animals.filter((a) => HERD_LIKE.has(a.species));
    for (const [index,a] of pets.entries()) {
      const match=input.matches?.[index];
      if(portal&&selected&&!match)fail("Choisissez un dossier ou un nouvel animal.");
      if(match&&match!=="new"){
        const current=must(d.patients.find(p=>p.id===match&&p.ownerId===client.id&&p.species===a.species&&!p.archived&&p.vitalStatus==="vivant"),"Animal incompatible.");
        if(patientIds.includes(current.id))fail("Animal sélectionné deux fois.");
        patientIds.push(current.id);
        continue;
      }
      const pid = uid("pat");
      d.patients.unshift({
        id: pid, code: nextCode(d, "patient", "PAT"), name: a.name || a.species, species: a.species, breed: a.breed ?? "", sex: a.sex ?? "inconnu", birthDate: "", chip: "", passport: "", insurance: "", color: "",
        ownerId: client.id, ownerHistory: [{ clientId: client.id, from: day, reason: "Pré-inscription par lien" }], allergies: [], alerts: [], vitalStatus: "vivant", vitals: [], vaccinations: [],
        notes: [{ id: uid("nt"), text: `Pré-inscription : ${speciesLine(a)}. Motif : ${r.reason}${r.urgent ? " (urgent)" : ""}`, authorId: ctx.user.id, date: ctx.now }],
        photos: [], exams: [], archived: false, createdAt: day, incomplete: true,
      } as unknown as import("../types").Patient);
      patientIds.push(pid);
    }
    let farmId: string | undefined;
    if (herd.length) {
      const options=d.farms.filter(f=>f.clientId===client.id);
      if(portal&&options.length&&!input.farmChoice)fail("Choisissez l’exploitation ou une nouvelle fiche.");
      const existing=input.farmChoice==="new"?undefined:input.farmChoice?must(options.find(f=>f.id===input.farmChoice),"Exploitation incompatible."):options[0];
      const lines = herd.map((a) => ({ species: a.species, count: Math.max(1, a.count ?? 1), category: [a.breed, a.age].filter(Boolean).join(", ") || undefined }));
      if (existing) {
        // Exploitation déjà connue : on ajoute les lots déclarés.
        if(!portal)for (const h of lines) {
          const lot = { id: uid("flot"), name: `${h.species}${h.category ? ` — ${h.category}` : ""} (déclaré par lien)`, species: h.species, category: h.category, startDate: day, status: "actif" as const };
          existing.lots.push(lot);
          existing.headcounts.push({ id: uid("hc"), lotId: lot.id, date: day, count: h.count, authorId: ctx.user.id, source: "declaration" });
          existing.movements.push({ id: uid("amv"), lotId: lot.id, date: day, type: "entree", count: h.count, note: "Effectif déclaré par pré-inscription" });
        }
        farmId = existing.id;
      } else {
        const input: FarmInput = { name: `Élevage de ${client.name}`, clientId: client.id, type: "mixte", location: r.owner.city ?? "", region: "", gps: "", access: "", managerName: client.name, managerPhone: client.phone, status: "actif", mapsUrl: undefined, herd: lines };
        const r2 = createFarm(d, ctx, input);
        if (!r2.ok) fail(r2.error);
        const created = r2.db.farms[0];
        d.farms.unshift(created);
        d.counters = r2.db.counters;
        farmId = created.id;
      }
    }
    client.notes = [{ id: uid("nt"), text: `Pré-inscription par lien le ${day}. ${r.animals.map(speciesLine).join(", ")}. Motif : ${r.reason}${r.urgent ? " (urgent)" : ""}${r.preferredDate ? ` · date souhaitée ${r.preferredDate}` : ""}${r.atHome ? " · à domicile / à la ferme" : ""}`, authorId: ctx.user.id, date: ctx.now }, ...(client.notes ?? [])];
    for(const n of d.notifications)if(n.id==="intake:"+x.id)n.read=true;
    Object.assign(x, { status: "client", clientId: client.id, patientIds, farmId, decidedById: ctx.user.id, decidedAt: ctx.now });
    audit(d, ctx, { module: "Clients", action: "Pré-inscription validée (client)", target: `${client.name} — ${r.animals.length} animal(aux)` });
    const what = [patientIds.length ? `${patientIds.length} fiche${patientIds.length > 1 ? "s" : ""} animal` : "", farmId ? "son exploitation" : ""].filter(Boolean).join(" et ");
    return { message: `Dossier de ${client.name} créé${x.knownClientId && input.useKnownClient !== false ? " (client déjà connu)" : ""} : ${what}. Vous pouvez démarrer la prise en charge.`, data: { clientId: client.id, patientIds, farmId } };
  });

/** Garder en prospect : entonnoir de suivi, à rappeler. */
export const acceptPreRegAsProspect: Service<{ id: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const x = must((d.preRegistrations ?? []).find((p) => p.id === input.id), "Demande introuvable.");
    pending(x);
    const r = x.request;
    const day = ctx.now.slice(0, 10);
    const herd = r.animals.some((a) => HERD_LIKE.has(a.species));
    const pet = r.animals.some((a) => !HERD_LIKE.has(a.species));
    d.prospects ??= [];
    const id = uid("prs");
    d.prospects.unshift({
      id, code: nextCode(d, "prospect", "PRS"), name: r.owner.name, phone: r.owner.phone, location: r.owner.city ?? "", source: "whatsapp", activity: herd && pet ? "mixte" : herd ? "rente" : "compagnie",
      animals: r.animals.map(speciesLine).join(" ; "), need: r.reason, difficulties: "", stage: "nouveau", nextAction: r.urgent ? "Rappeler tout de suite (urgent)" : "Rappeler pour fixer le rendez-vous", nextActionDate: r.preferredDate && r.preferredDate >= day ? r.preferredDate : day,
      estimatedValue: 0, ownerId: ctx.user.id, establishmentId: ctx.establishmentId, createdAt: day, updatedAt: day, history: [{ date: ctx.now, userId: ctx.user.id, action: "Pré-inscription par lien", note: r.reason }],
    } as import("../types").Prospect);
    for(const n of d.notifications)if(n.id==="intake:"+x.id)n.read=true;
    Object.assign(x, { status: "prospect", prospectId: id, decidedById: ctx.user.id, decidedAt: ctx.now });
    audit(d, ctx, { module: "Clients", action: "Pré-inscription en prospect", target: r.owner.name });
    return { message: `${r.owner.name} ajouté aux prospects, à rappeler.`, data: id };
  });

export const rejectPreReg: Service<{ id: string; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const x = must((d.preRegistrations ?? []).find((p) => p.id === input.id), "Demande introuvable.");
    pending(x);
    for(const n of d.notifications)if(n.id==="intake:"+x.id)n.read=true;
    Object.assign(x, { status: "refuse", note: input.note?.trim() || undefined, decidedById: ctx.user.id, decidedAt: ctx.now });
    return { message: "Demande écartée." };
  });

export const saveRegistrationSettings: Service<{ whatsapp: string; welcome?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const w = input.whatsapp.replace(/[^\d+ ]/g, "").trim();
    if (w.replace(/\D/g, "").length < 8) fail("Numéro WhatsApp de la clinique requis.");
    d.settings.registration = { whatsapp: w, welcome: input.welcome?.trim().slice(0, 300) || undefined };
    return { message: "Lien d'inscription prêt." };
  });
