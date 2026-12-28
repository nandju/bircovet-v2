import { vaccineKey } from "../preventionStatus";
import {necError} from "../condition";
import { isMapsUrl } from "../birthInput";
import { uid } from "../format";
import type { Patient, Vaccination, Vital } from "../types";
import { audit, fail, must, nextCode, produce, requireOnline, requireRole, type Service } from "./core";
import { queueIfOffline } from "./syncService";

export type PatientInput = Pick<
  Patient,
  "name" | "species" | "breed" | "sex" | "birthDate" | "birthDateEstimated" | "chip" | "passport" | "insurance" | "color" | "ownerId" | "allergies" | "alerts" | "avatar"
> & Partial<Pick<Patient, "withersCm" | "birthdayWish" | "socialConsent" | "birthPrecision" | "mapsUrl" | "nacKind" | "icon" | "setting" | "motherId">> & { initialWeight?: number };

function validate(p: Pick<Patient, "name" | "species" | "ownerId" | "birthDate" | "mapsUrl" | "withersCm">) {
  if(p.withersCm!=null&&(!Number.isFinite(p.withersCm)||p.withersCm<=0))fail("Taille au garrot invalide.");
  if (!p.name.trim()) fail("Le nom de l'animal est obligatoire.");
  if (!p.species) fail("L'espèce est obligatoire.");
  if (!p.ownerId) fail("Le propriétaire est obligatoire.");
  if (!p.birthDate) fail("La naissance est obligatoire : date exacte, mois, année ou âge.");
  if (p.mapsUrl && !isMapsUrl(p.mapsUrl)) fail("La localisation doit être un lien Google Maps.");
}

export const createPatient: Service<PatientInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    validate(input);
    must(d.clients.find((c) => c.id === input.ownerId && c.status === "actif"), "Propriétaire introuvable ou archivé.");
    const id = uid("pat");
    const code = nextCode(d, "patient", "PAT");
    const { initialWeight, ...rest } = input;
    d.patients.unshift({
      ...rest,
      id,
      code,
      ownerHistory: [{ clientId: input.ownerId, from: ctx.now.slice(0, 10), reason: "Premier enregistrement" }],
      vitalStatus: "vivant",
      vitals: initialWeight ? [{ id: uid("vit"), date: ctx.now, weightKg: initialWeight, authorId: ctx.user.id }] : [],
      vaccinations: [],
      notes: [],
      photos: [],
      exams: [],
      archived: false,
      createdAt: ctx.now.slice(0, 10),
    });
    audit(d, ctx, { module: "Patients", action: "Création", target: `${code} — ${input.name}` });
    return { message: `Patient ${code} enregistré.`, data: id };
  });

export const updatePatient: Service<{ id: string; patch: Partial<Omit<PatientInput, "ownerId">> }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === id));
    if (p.vitalStatus === "decede") fail("Dossier d'un animal décédé : modification verrouillée dans la démonstration.");
    const { initialWeight: _w, ...rest } = patch;
    void _w;
    if ("motherId" in rest && rest.motherId!==p.motherId){
      if(p.litterId)fail("Lien géré par la portée.");
      if(rest.motherId){
        const mother=must(d.patients.find(x=>x.id===rest.motherId));
        if(mother.ownerId!==p.ownerId||mother.species!==p.species||!mother.sex.startsWith("femelle")||(mother.birthDate&&p.birthDate&&mother.birthDate>=p.birthDate))fail("Vérifiez la mère, son espèce et son âge.");
        const seen=new Set([p.id]);
        let parent:Patient|undefined=mother;
        while(parent){if(seen.has(parent.id))fail("Filiation circulaire.");seen.add(parent.id);const mid:string|undefined=parent.motherId;parent=d.patients.find(x=>x.id===mid)}
      }
    }
    Object.assign(p, rest);
    validate(p);
    p.incomplete = false;
    audit(d, ctx, { module: "Patients", action: "Modification", target: `${p.code} — ${p.name}` });
    return { message: "Fiche patient enregistrée." };
  });

export const addVital: Service<{ patientId: string; vital: Omit<Vital, "id" | "authorId" | "date"> & { date?: string } }> = (db, ctx, { patientId, vital }) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === patientId));
    if (!(vital.weightKg > 0)) fail("Le poids doit être positif.");
    const issue=necError(vital.condition,p.species);if(issue)fail(issue);
    if (vital.bcs !== undefined && !(vital.bcs >= 1 && vital.bcs <= 9)) fail("Note d'état corporel : de 1 à 9.");
    p.vitals.push({ ...vital, id: uid("vit"), date: vital.date || ctx.now, authorId: ctx.user.id });
    p.vitals.sort((a, b) => a.date.localeCompare(b.date));
    return { message: "Constantes enregistrées (datées et attribuées)." };
  });

export const addVaccination: Service<{ patientId: string; vac: Omit<Vaccination, "id" | "authorId"> }> = (db, ctx, { patientId, vac }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "enregistrement de vaccination");
    const p = must(d.patients.find((x) => x.id === patientId));
    if (!vac.name.trim()) fail("Nom du vaccin requis.");
    p.vaccinations.unshift({ ...vac, id: uid("vac"), authorId: ctx.user.id });
    return { message: vac.nextDue ? "Vaccination enregistrée ; rappel configuré à la date saisie." : "Vaccination enregistrée (aucun rappel automatique)." };
  });

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export interface SettleReminderInput {
  patientId: string;
  vaccinationId: string;
  /** carnet : noté ici, sans stock ; lie : déjà enregistré sous un autre nom ; date : rappel déplacé ; arret : plus de rappel. */
  how: "carnet" | "lie" | "date" | "arret";
  date?: string;
  nextDue?: string;
  lotRef?: string;
  byId?: string;
  consultationId?: string;
  reason?: string;
}
/** v125 : rappel de vaccin réglé depuis l'agenda, les rappels ou la fiche de l'animal. */
export const settleVaccineReminder: Service<SettleReminderInput> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "suivi des rappels de vaccin");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    const v = must(p.vaccinations.find((x) => x.id === input.vaccinationId), "Vaccin introuvable.");
    const today = ctx.now.slice(0, 10), key = vaccineKey(v.name);
    const note = (action: string, newValue: string) => audit(d, ctx, { module: "Patients", action, target: `${p.name} · ${v.name}`, oldValue: v.nextDue?.slice(0, 10), newValue });
    // Les injections plus anciennes du même vaccin ne doivent pas faire revenir le rappel.
    const close = (why: "fait" | "arret") => {
      for (const x of p.vaccinations)
        if (x.nextDue && (x.id === v.id || (vaccineKey(x.name) === key && x.date <= v.date))) {
          x.closedDue = { due: x.nextDue, why, at: ctx.now, byId: ctx.user.id, reason: input.reason?.trim() || undefined };
          x.nextDue = undefined;
        }
    };
    if (input.how === "lie") {
      const by = input.byId ? p.vaccinations.find((x) => x.id === input.byId) : p.vaccinations.find((x) => !!input.consultationId && x.consultationId === input.consultationId);
      if (!by || by.id === v.id) fail("Vaccin du carnet introuvable.");
      if (by.date.slice(0, 10) < v.date.slice(0, 10)) fail("Ce vaccin a été fait avant : il ne peut pas répondre à ce rappel.");
      if (v.nextDue) { note("Rappel de vaccin fait", `${by.name} du ${by.date.slice(0, 10)}`); close("fait"); }
      return { message: `Rappel fermé : ${by.name} fait le ${by.date.slice(0, 10).split("-").reverse().join("/")}.${by.nextDue ? "" : " Aucun prochain rappel n'est prévu."}` };
    }
    if (!v.nextDue) fail("Ce rappel est déjà fermé.");
    if (input.how === "date") {
      if (!DAY.test(input.nextDue ?? "")) fail("Indiquez la nouvelle date.");
      if (input.nextDue! <= v.date.slice(0, 10)) fail("Le rappel doit être après la date du vaccin.");
      note("Date de rappel corrigée", input.nextDue!);
      v.nextDue = input.nextDue;
      return { message: `Rappel déplacé au ${input.nextDue!.split("-").reverse().join("/")}.` };
    }
    if (input.how === "arret") {
      note("Rappel de vaccin arrêté", input.reason?.trim() || "sans motif");
      close("arret");
      return { message: "Rappel arrêté. Le vaccin reste dans le carnet." };
    }
    if (!DAY.test(input.date ?? "")) fail("Indiquez la date du vaccin.");
    if (input.date! > today) fail("La date du vaccin ne peut pas être dans le futur.");
    if (input.date! <= v.date.slice(0, 10)) fail(`Ce vaccin est déjà noté le ${v.date.slice(0, 10).split("-").reverse().join("/")} : indiquez une date plus récente.`);
    if (input.nextDue && input.nextDue <= input.date!) fail("Le prochain rappel doit être après la date du vaccin.");
    note("Rappel de vaccin fait", `carnet, ${input.date}`);
    close("fait");
    p.vaccinations.unshift({ id: uid("vac"), name: v.name, date: input.date!, nextDue: input.nextDue || undefined, lotRef: input.lotRef?.trim() || undefined, authorId: ctx.user.id });
    return { message: `Vaccin noté dans le carnet.${input.nextDue ? ` Prochain rappel le ${input.nextDue.split("-").reverse().join("/")}.` : " Aucun prochain rappel."}` };
  });

/** Rétablir un rappel fermé par erreur. */
export const reopenVaccineReminder: Service<{ patientId: string; vaccinationId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "suivi des rappels de vaccin");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    const v = must(p.vaccinations.find((x) => x.id === input.vaccinationId), "Vaccin introuvable.");
    if (!v.closedDue) fail("Ce rappel n'est pas fermé.");
    if (p.vaccinations.some((x) => x.id !== v.id && vaccineKey(x.name) === vaccineKey(v.name) && x.date > v.date)) fail("Le même vaccin a été refait depuis : corrigez plutôt la ligne la plus récente.");
    v.nextDue = v.closedDue.due;
    v.closedDue = undefined;
    audit(d, ctx, { module: "Patients", action: "Rappel de vaccin rétabli", target: `${p.name} · ${v.name}`, newValue: v.nextDue });
    return { message: "Rappel rétabli." };
  });

/** Corriger une ligne du carnet saisie à la main (faute de nom, date, lot, rappel). */
export const correctVaccination: Service<{ patientId: string; vaccinationId: string; name: string; date: string; lotRef?: string; nextDue?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant"], "correction du carnet");
    const p = must(d.patients.find((x) => x.id === input.patientId), "Animal introuvable.");
    const v = must(p.vaccinations.find((x) => x.id === input.vaccinationId), "Vaccin introuvable.");
    if (v.consultationId) fail("Ce vaccin vient d'une consultation : corrigez-le sur sa fiche (le stock suit).");
    if (d.prophylaxisPlans?.some((x) => x.steps.some((s) => s.logId === v.id))) fail("Ce vaccin vient d'un programme de prophylaxie : corrigez-le dans le programme.");
    if (!input.name.trim()) fail("Nom du vaccin requis.");
    if (!DAY.test(input.date) || input.date > ctx.now.slice(0, 10)) fail("Date du vaccin invalide.");
    if (input.nextDue && input.nextDue <= input.date) fail("Le prochain rappel doit être après la date du vaccin.");
    const text = (x: { name: string; date: string; lotRef?: string; nextDue?: string }) => [x.name, x.date.slice(0, 10), x.lotRef, x.nextDue && `rappel ${x.nextDue.slice(0, 10)}`].filter(Boolean).join(" · ");
    const old = text(v);
    v.name = input.name.trim(); v.date = input.date; v.lotRef = input.lotRef?.trim() || undefined; v.nextDue = input.nextDue || undefined;
    if (v.nextDue) v.closedDue = undefined;
    audit(d, ctx, { module: "Patients", action: "Carnet de vaccination corrigé", target: p.name, oldValue: old, newValue: text(v) });
    return { message: "Vaccin corrigé." };
  });

export const addPatientNote: Service<{ patientId: string; text: string }> = (db, ctx, { patientId, text }) =>
  produce(db, (d) => {
    if (!text.trim()) fail("La note est vide.");
    const p = must(d.patients.find((x) => x.id === patientId));
    const noteId = uid("note");
    p.notes.unshift({ id: noteId, text, authorId: ctx.user.id, date: ctx.now, syncStatus: ctx.offline ? "en_attente" : "synchronise" });
    queueIfOffline(d, ctx, "note_patient", { kind: "patient", id: patientId }, text, `Note patient ${p.code} — ${p.name}`, noteId);
    return { message: ctx.offline ? "Note enregistrée localement — en attente de synchronisation." : "Note ajoutée au dossier." };
  });

/** Cession : l'historique est conservé, les dettes antérieures restent à l'ancien propriétaire. */
export const transferOwnership: Service<{ patientId: string; newOwnerId: string; reason: string; date: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireOnline(ctx, "Cession de propriété");
    const p = must(d.patients.find((x) => x.id === input.patientId));
    if (input.newOwnerId === p.ownerId) fail("Le nouveau propriétaire est identique à l'actuel.");
    if (!input.reason.trim()) fail("Motif de cession requis.");
    const newOwner = must(d.clients.find((c) => c.id === input.newOwnerId), "Nouveau propriétaire introuvable.");
    const current = p.ownerHistory.find((h) => !h.to);
    if (current) current.to = input.date;
    const oldOwnerId = p.ownerId;
    p.ownerHistory.push({ clientId: input.newOwnerId, from: input.date, reason: input.reason });
    p.ownerId = input.newOwnerId;
    audit(d, ctx, {
      module: "Patients",
      action: "Cession de propriété",
      target: `${p.code} — ${p.name}`,
      oldValue: d.clients.find((c) => c.id === oldOwnerId)?.name,
      newValue: newOwner.name,
      reason: `${input.reason} — dettes antérieures NON transférées`,
    });
    return { message: "Cession enregistrée. L'historique est conservé ; les dettes antérieures restent attribuées à l'ancien propriétaire." };
  });

/** Déclaration de décès : confirmation explicite + trace au journal. */
export const declareDeath: Service<{ patientId: string; date: string; reason: string; confirm: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet"], "déclaration de décès");
    const p = must(d.patients.find((x) => x.id === input.patientId));
    if (input.confirm.trim().toUpperCase() !== p.name.trim().toUpperCase()) fail("Confirmation incorrecte : saisissez exactement le nom de l'animal.");
    if (!input.reason.trim()) fail("Le motif est obligatoire.");
    if (p.vitalStatus === "decede") fail("Le décès est déjà enregistré.");
    p.vitalStatus = "decede";
    p.deathDate = input.date;
    p.deathReason = input.reason;
    d.appointments.forEach((a) => {
      if (a.patientId === p.id && a.start.slice(0, 10) >= input.date && (a.status === "planifie" || a.status === "confirme")) {
        a.status = "annule";
        a.queueStatus = "annule";
        a.cancelReason = "Décès de l'animal";
      }
    });
    audit(d, ctx, { module: "Patients", action: "Déclaration de décès", target: `${p.code} — ${p.name}`, oldValue: "Vivant", newValue: "Décédé", reason: input.reason, decision: "Confirmation explicite saisie" });
    return { message: "Statut vital mis à jour (trace enregistrée au journal). Rendez-vous futurs annulés." };
  });

export const setPatientAlerts: Service<{ patientId: string; allergies: string[]; alerts: string[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === input.patientId));
    p.allergies = input.allergies.filter(Boolean);
    p.alerts = input.alerts.filter(Boolean);
    audit(d, ctx, { module: "Patients", action: "Mise à jour des alertes cliniques", target: p.code });
    return { message: "Alertes cliniques mises à jour." };
  });

/** Photo du dossier patient (data URL — petits fichiers, démo locale). */
export const addPatientPhoto: Service<{ patientId: string; dataUrl: string; caption: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === input.patientId));
    if (!input.dataUrl.startsWith("data:image/")) fail("Image requise (PNG, JPG, WebP).");
    p.photos.unshift({ id: uid("ph"), dataUrl: input.dataUrl, caption: input.caption.trim(), date: ctx.now.slice(0, 10) });
    audit(d, ctx, { module: "Patients", action: "Ajout de photo", target: `${p.code} — ${p.name}` });
    return { message: "Photo ajoutée au dossier." };
  });

export const removePatientPhoto: Service<{ patientId: string; photoId: string }> = (db, ctx, { patientId, photoId }) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === patientId));
    const ph = must(p.photos.find((x) => x.id === photoId), "Photo introuvable.");
    p.photos = p.photos.filter((x) => x.id !== photoId);
    // La photo servait de photo de profil : la miniature revient au pictogramme de l'espèce.
    if (p.avatar === ph.dataUrl) delete p.avatar;
    audit(d, ctx, { module: "Patients", action: "Suppression de photo", target: `${p.code} — ${p.name}`, oldValue: ph.caption || `photo du ${ph.date}` });
    return { message: "Photo retirée du dossier." };
  });

/** Corriger la légende d'une photo du dossier, sans la supprimer. */
export const updatePatientPhoto: Service<{ patientId: string; photoId: string; caption: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === input.patientId));
    const ph = must(p.photos.find((x) => x.id === input.photoId), "Photo introuvable.");
    const caption = input.caption.trim().slice(0, 140);
    if (caption === ph.caption) return { message: "Légende inchangée." };
    audit(d, ctx, { module: "Patients", action: "Légende de photo modifiée", target: `${p.code} — ${p.name}`, oldValue: ph.caption || "(sans légende)", newValue: caption || "(sans légende)" });
    ph.caption = caption;
    return { message: "Légende enregistrée." };
  });

/** Photo de profil de l'animal (miniature dans les listes, la fiche client, la consultation). */
export const setPatientAvatar: Service<{ patientId: string; dataUrl?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === input.patientId));
    if (input.dataUrl && !input.dataUrl.startsWith("data:image/")) fail("Image requise (photo, JPG, PNG).");
    if (input.dataUrl) p.avatar = input.dataUrl;
    else delete p.avatar;
    audit(d, ctx, { module: "Patients", action: input.dataUrl ? "Photo de profil" : "Photo de profil retirée", target: `${p.code} — ${p.name}` });
    return { message: input.dataUrl ? `Photo de ${p.name} enregistrée.` : "Photo de profil retirée." };
  });

/** Examen complémentaire consigné au dossier (radiographie, biologie…). */
export const addPatientExam: Service<{ patientId: string; type: Patient["exams"][number]["type"]; label: string; result: string; fileName?: string; consultationId?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.patients.find((x) => x.id === input.patientId));
    if (!input.label.trim()) fail("Intitulé de l'examen requis.");
    p.exams.unshift({ id: uid("exm"), date: ctx.now.slice(0, 10), type: input.type, label: input.label.trim(), result: input.result.trim(), fileName: input.fileName, consultationId: input.consultationId, authorId: ctx.user.id });
    audit(d, ctx, { module: "Patients", action: "Examen complémentaire consigné", target: `${p.code} — ${p.name}`, newValue: input.type });
    return { message: "Examen consigné au dossier médical." };
  });
