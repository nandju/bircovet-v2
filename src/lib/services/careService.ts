import { careSummary, CARE_REASON, defaultNextCheck } from "../care";
import { addDays, uid } from "../format";
import {necError} from "../condition";
import type { AttachedPhoto, CareCase, CareFollowUp, CareTreatment, FarmAnimal, FarmAnimalMeasure, FarmIntervention, InvoiceLine } from "../types";
import { cleanPhotos } from "../photos";
import { buildInvoice } from "./invoicesService";
import { startPlanInDraft } from "./followUpService";
import { settingsOf } from "../followup";
import { audit, fail, must, nextCode, produce, requireRole, type Service } from "./core";

const ROLES = ["dg", "vet", "assistant"] as const;

export const registerFarmAnimal: Service<{ farmId: string; animal: Omit<FarmAnimal, "id" | "status" | "addedAt"> }, string> = (db, ctx, { farmId, animal }) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "identification d'animaux");
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    if (!animal.tag.trim()) fail("Numéro de boucle ou d'identification requis.");
    f.animals = f.animals ?? [];
    if (f.animals.some((a) => a.tag.trim().toLowerCase() === animal.tag.trim().toLowerCase() && a.status === "present")) fail(`Le n° ${animal.tag} existe déjà dans cet élevage.`);
    const id = uid("fan");
    f.animals.push({ ...animal, tag: animal.tag.trim(), name: animal.name?.trim() || undefined, id, status: "present", addedAt: ctx.now.slice(0, 10) });
    return { message: `Animal n° ${animal.tag.trim()} identifié.`, data: id };
  });

/** v104 : plusieurs animaux d'un coup (une ligne par animal). Tout ou rien : une erreur et rien n'est enregistré. */
export const registerFarmAnimals: Service<{ farmId: string; animals: (Omit<FarmAnimal, "id" | "status" | "addedAt"> & { motherTag?: string; line?: number })[] }, number> = (db, ctx, { farmId, animals }) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "identification d'animaux");
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    if (!animals.length) fail("Aucun animal à enregistrer.");
    if (animals.length > 500) fail("500 animaux au plus par envoi.");
    f.animals = f.animals ?? [];
    const seen = new Set(f.animals.filter((a) => a.status === "present").map((a) => a.tag.trim().toLowerCase()));
    const today = ctx.now.slice(0, 10);
    animals.forEach((a, i) => {
      const tag = a.tag.trim();
      if (!tag) fail(`Ligne ${i + 1} : numéro manquant.`);
      if (seen.has(tag.toLowerCase())) fail(`Ligne ${i + 1} : le n° ${tag} existe déjà.`);
      if (a.birthDate && a.birthDate > today) fail(`Ligne ${i + 1} : naissance dans le futur.`);
      seen.add(tag.toLowerCase());
      const { motherTag: _m, line: _l, ...rest } = a;
      void _m; void _l;
      f.animals!.push({ ...rest, tag, name: a.name?.trim() || undefined, id: uid("fan"), status: "present", addedAt: today });
    });
    // Mères citées par leur n°, y compris dans la même liste.
    const byTag = new Map(f.animals.filter((x) => x.status === "present").map((x) => [x.tag.toLowerCase(), x]));
    animals.forEach((a, i) => {
      if (!a.motherTag || a.motherId) return;
      const m = byTag.get(a.motherTag.trim().toLowerCase());
      if (!m) fail(`Ligne ${a.line ?? i + 1} : mère n° ${a.motherTag} introuvable.`);
      byTag.get(a.tag.trim().toLowerCase())!.motherId = m!.id;
    });
    audit(d, ctx, { module: "Exploitations", action: "Animaux identifiés", target: f.name, newValue: String(animals.length) });
    return { message: `${animals.length} animal(aux) identifié(s).`, data: animals.length };
  });

/** Fiche d'un animal identifié : photo, tatouage, naissance (les autres champs restent inchangés). */
export const updateFarmAnimal: Service<{ farmId: string; animalId: string; patch: Partial<Pick<FarmAnimal, "name" | "breed" | "sex" | "ageText" | "photo" | "tattoo" | "tattooPhoto" | "birthDate" | "lotId" | "category" | "motherId" | "notes" | "status">> }> = (db, ctx, { farmId, animalId, patch }) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "fiche d'un animal identifié");
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    const a = must((f.animals ?? []).find((x) => x.id === animalId), "Animal introuvable.");
    if (patch.birthDate && patch.birthDate > ctx.now.slice(0, 10)) fail("Date de naissance dans le futur.");
    // Limite réservée aux NOUVELLES photos : une photo déjà enregistrée (même trop lourde) ne bloque pas la fiche.
    for (const [ph, old] of [[patch.photo, a.photo], [patch.tattooPhoto, a.tattooPhoto]] as const) if (ph && ph !== old && (!ph.startsWith("data:image/") || ph.length > 300_000)) fail("Photo invalide ou trop lourde : reprenez-la (elle est réduite automatiquement).");
    Object.assign(a, patch);
    audit(d, ctx, { module: "Exploitations", action: "Fiche d'animal identifié", target: `${f.name} · n° ${a.tag}` });
    return { message: `Fiche du n° ${a.tag} enregistrée.` };
  });

/** Mensurations datées d'un animal identifié, avec le poids pesé et/ou estimé. */
export const addFarmAnimalMeasure: Service<{ farmId: string; animalId: string; measure: Omit<FarmAnimalMeasure, "id" | "byId"> }> = (db, ctx, { farmId, animalId, measure }) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "mensurations");
    const f = must(d.farms.find((x) => x.id === farmId), "Exploitation introuvable.");
    const a = must((f.animals ?? []).find((x) => x.id === animalId), "Animal introuvable.");
    const issue=necError(measure.condition,a.species);if(issue)fail(issue);
    const nums = [measure.weightKg, measure.chestCm, measure.lengthCm, measure.heightCm];
    if (!nums.some((n) => n && n > 0)) fail("Saisissez au moins un poids ou une mensuration.");
    if (nums.some((n) => n != null && !(n > 0))) fail("Les valeurs doivent être positives.");
    if (measure.date > ctx.now.slice(0, 10)) fail("Date dans le futur.");
    a.measures = [{ ...measure, id: uid("fme"), byId: ctx.user.id }, ...(a.measures ?? [])].sort((x, y) => y.date.localeCompare(x.date));
    audit(d, ctx, { module: "Exploitations", action: "Mensurations", target: `${f.name} · n° ${a.tag}`, newValue: [measure.weightKg && `${measure.weightKg} kg pesé`, measure.estimatedKg && `${measure.estimatedKg} kg estimé`].filter(Boolean).join(" · ") || undefined });
    return { message: "Mensurations enregistrées." };
  });

/** v133 : correction du poids estimé selon l'état corporel. Choix d'un vétérinaire de la clinique ; case vide = aucune correction. */
export const saveWeightStates: Service<{ veryThin?: number; thin?: number; fat?: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "correction du poids estimé");
    const v = { veryThin: input.veryThin || undefined, thin: input.thin || undefined, fat: input.fat || undefined };
    for (const x of Object.values(v)) if (x !== undefined && !(x > 0 && x <= 30)) fail("Indiquez un pourcentage entre 0 et 30.");
    if (v.thin && v.veryThin && v.veryThin < v.thin) fail("« Très maigre » doit retirer au moins autant que « Maigre ».");
    d.settings.weightStates = { ...v, byId: ctx.user.id, at: ctx.now.slice(0, 10) };
    audit(d, ctx, { module: "Patients", action: "Correction du poids selon l'état", target: "Réglages", newValue: `très maigre ${v.veryThin ?? "—"} %, maigre ${v.thin ?? "—"} %, gras ${v.fat ?? "—"} %` });
    return { message: "Corrections enregistrées." };
  });

export interface CareInput {
  /** Photos des signes observés à l'examen. */
  photos?: AttachedPhoto[];
  farmId: string;
  scope: CareCase["scope"];
  reason: CareCase["reason"];
  animalId?: string;
  /** Nouvel animal à identifier en même temps. */
  newAnimal?: Omit<FarmAnimal, "id" | "status" | "addedAt">;
  lotId?: string;
  species: string;
  count: number;
  date: string;
  vetId: string;
  missionId?: string;
  complaint: string;
  exam: CareCase["exam"];
  diagnosis: string;
  treatments: Omit<CareTreatment, "id">[];
  advice: string;
  nextCheckDays?: number;
  /** Consigner dans le rapport de visite du jour. */
  addToVisit: boolean;
  parentId?: string;
}

const KIND_OF: Record<CareCase["reason"], FarmIntervention["kind"]> = { appel: "traitement", visite_routine: "conseil", traitement_routine: "traitement", pathologie: "traitement" };

export const openCareCase: Service<CareInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "prise en charge en élevage");
    const f = must(d.farms.find((x) => x.id === input.farmId), "Exploitation introuvable.");
    if (!input.species) fail("Espèce requise.");
    if (input.scope === "lot" && !input.lotId) fail("Choisissez la bande ou le lot.");
    if (!(input.count >= 1)) fail("Nombre d'animaux concernés : 1 minimum.");
    if (input.reason === "appel" && !input.complaint.trim()) fail("Décrivez le motif de l'appel (ce que présente l'animal).");
    let animalId = input.animalId;
    if (input.scope === "animal") {
      if (input.newAnimal) {
        if (!input.newAnimal.tag.trim()) fail("Numéro de boucle requis pour identifier l'animal.");
        f.animals = f.animals ?? [];
        if (f.animals.some((a) => a.tag.trim().toLowerCase() === input.newAnimal!.tag.trim().toLowerCase() && a.status === "present")) fail(`Le n° ${input.newAnimal.tag} existe déjà : choisissez-le dans la liste.`);
        animalId = uid("fan");
        f.animals.push({ ...input.newAnimal, tag: input.newAnimal.tag.trim(), id: animalId, status: "present", addedAt: input.date });
      }
      if (!animalId) fail("Choisissez l'animal ou identifiez-le.");
    }
    const treatments = input.treatments.filter((t) => t.product.trim()).map((t) => ({ ...t, product: t.product.trim(), id: uid("ctr") }));
    const id = uid("care");
    const code = nextCode(d, "care", "PEC");
    const days = input.nextCheckDays ?? CARE_REASON[input.reason].days;
    const c: CareCase = {
      id, code, farmId: f.id, scope: input.scope, reason: input.reason, animalId, lotId: input.lotId || undefined, species: input.species, count: input.scope === "animal" ? 1 : input.count,
      openedAt: input.date, vetId: input.vetId || ctx.user.id, missionId: input.missionId || undefined, complaint: input.complaint.trim(), exam: { ...input.exam, findings: input.exam.findings.trim() },
      diagnosis: input.diagnosis.trim(), treatments, advice: input.advice.trim(), status: "en_cours", parentId: input.parentId, ...(input.photos?.length ? { photos: cleanPhotos(input.photos) } : {}),
      nextCheck: days > 0 ? addDays(input.date, days) : defaultNextCheck(input.reason, input.date), followUps: [],
    };
    d.careCases = d.careCases ?? [];
    d.careCases.unshift(c);
    // Chaque traitement apparaît aussi dans l'historique des interventions de l'élevage.
    f.interventions = f.interventions ?? [];
    for (const t of treatments.length ? treatments : [{ product: "", count: c.count } as CareTreatment])
      f.interventions.unshift({ id: uid("fint"), date: input.date, kind: KIND_OF[input.reason], species: input.species, lotId: input.lotId || undefined, count: t.count || c.count, product: t.product || undefined, productId: t.productId, problem: input.diagnosis.trim() || input.complaint.trim() || undefined, note: `${code}${t.dose ? ` · ${t.dose}` : ""}${t.route ? ` · ${t.route}` : ""}`, byId: ctx.user.id, missionId: input.missionId || undefined });
    if (input.addToVisit) {
      const text = careSummary(d, c);
      const same = f.visits.find((v) => v.date === input.date && v.vetId === c.vetId);
      if (same) same.report = `${same.report ? `${same.report}\n\n` : ""}[${code}] ${text}`;
      else f.visits.unshift({ id: uid("vis"), date: input.date, vetId: c.vetId, purpose: CARE_REASON[input.reason].label, report: `[${code}] ${text}`, missionId: input.missionId || undefined });
    }
    if (input.parentId) {
      const p = d.careCases.find((x) => x.id === input.parentId);
      if (p) p.followUps.push({ id: uid("cfu"), date: input.date, byId: ctx.user.id, channel: "visite", state: "stable", note: `Prise en charge étendue : ${code} (${c.scope === "cheptel" ? "tout le cheptel" : "bande"}, ${c.count} animaux).` });
    }
    // Suivi client relié à la prise en charge : remerciement, nouvelles du traitement, compte rendu.
    let followed = false;
    if (settingsOf(d).autoStart.mission && !(d.followUps ?? []).some((p) => p.status === "actif" && p.farmId === f.id && p.source === "prise_en_charge" && p.sourceId === input.parentId)) {
      startPlanInDraft(d, ctx, { clientId: f.clientId, farmId: f.id, context: "rente", source: "prise_en_charge", sourceId: id, label: `Prise en charge ${code} — ${f.name}`, motif: input.diagnosis.trim() || input.complaint.trim() || CARE_REASON[input.reason].label, startDate: input.date, ownerId: c.vetId });
      followed = true;
    }
    audit(d, ctx, { module: "Exploitations", action: "Prise en charge", target: `${code} — ${f.code}` });
    if (followed) return { message: `${code} ouverte. Suivi client programmé ; prochaine prise de nouvelles le ${c.nextCheck?.split("-").reverse().join("/")}.`, data: id };
    return { message: `${code} ouverte. Prochaine prise de nouvelles le ${c.nextCheck?.split("-").reverse().join("/")}.`, data: id };
  });

export const logCareFollowUp: Service<{ caseId: string; channel: CareFollowUp["channel"]; state: CareFollowUp["state"]; sick?: number; dead?: number; note: string; nextCheckDays?: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "accueil"], "suivi des prises en charge");
    const c = must((d.careCases ?? []).find((x) => x.id === input.caseId), "Prise en charge introuvable.");
    if (c.status !== "en_cours") fail("Cette prise en charge est clôturée.");
    if (!input.note.trim()) fail("Notez ce que l'éleveur a dit.");
    if ((input.dead ?? 0) < 0 || (input.sick ?? 0) < 0) fail("Nombres invalides.");
    const today = ctx.now.slice(0, 10);
    c.followUps.push({ id: uid("cfu"), date: today, byId: ctx.user.id, channel: input.channel, state: input.state, sick: input.sick, dead: input.dead, note: input.note.trim() });
    if (input.state === "gueri" || (input.state === "deces" && c.scope === "animal")) {
      c.status = input.state === "gueri" ? "gueri" : "deces";
      c.closedAt = today;
      c.nextCheck = undefined;
      c.outcome = input.note.trim();
    } else c.nextCheck = addDays(today, Math.max(1, input.nextCheckDays ?? (input.state === "aggravation" ? 1 : 3)));
    if (c.scope === "animal" && input.state === "deces") {
      const f = d.farms.find((x) => x.id === c.farmId);
      const a = f?.animals?.find((x) => x.id === c.animalId);
      if (a) a.status = "mort";
    }
    return { message: c.status === "en_cours" ? `Nouvelles notées. Prochain point le ${c.nextCheck?.split("-").reverse().join("/")}.` : "Nouvelles notées : prise en charge clôturée." };
  });

export const closeCareCase: Service<{ caseId: string; status: Exclude<CareCase["status"], "en_cours">; outcome: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "clôture de prise en charge");
    const c = must((d.careCases ?? []).find((x) => x.id === input.caseId));
    if (c.status !== "en_cours") fail("Déjà clôturée.");
    c.status = input.status;
    c.closedAt = ctx.now.slice(0, 10);
    c.outcome = input.outcome.trim() || undefined;
    c.nextCheck = undefined;
    return { message: "Prise en charge clôturée." };
  });

/** Photos des signes observés (ajout ou retrait après l'ouverture). */
export const setCarePhotos: Service<{ caseId: string; photos: AttachedPhoto[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "photos de prise en charge");
    const c = must((d.careCases ?? []).find((x) => x.id === input.caseId), "Prise en charge introuvable.");
    c.photos = cleanPhotos(input.photos);
    audit(d, ctx, { module: "Exploitations", action: "Photos de prise en charge", target: c.code, newValue: String(c.photos.length) });
    return { message: "Photos enregistrées." };
  });

/** Facture brouillon de la prise en charge (actes et produits), envoyée ensuite en validation comme toute facture. */
export const invoiceCareCase: Service<{ caseId: string; lines: InvoiceLine[] }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "accueil"], "facturation");
    const c = must((d.careCases ?? []).find((x) => x.id === input.caseId), "Prise en charge introuvable.");
    if (c.invoiceId && d.invoices.some((i) => i.id === c.invoiceId && i.status !== "annulee")) fail("Cette prise en charge est déjà facturée.");
    const f = must(d.farms.find((x) => x.id === c.farmId), "Exploitation introuvable.");
    const lines = input.lines.filter((l) => l.qty > 0 && l.label.trim());
    if (!lines.length) fail("Ajoutez au moins une ligne à facturer.");
    const id = buildInvoice(d, ctx, { clientId: f.clientId, lines, notes: `Prise en charge ${c.code} — ${f.name}` });
    c.invoiceId = id;
    audit(d, ctx, { module: "Exploitations", action: "Facturation de prise en charge", target: c.code });
    return { message: "Facture brouillon créée : vérifiez-la puis envoyez-la en validation.", data: id };
  });
