import { phoneKey } from "../clientActivity";
import { normalize, uid } from "../format";
import { activeParticipants, participantDue, type RosterRow } from "../trainings";
import type { ActionCtx, Client, DemoDB, InvoiceLine, Participant, Training, TrainingContact, TrainingCost, TrainingResource, TrainingSession } from "../types";

import { audit, fail, must, nextCode, notify, produce, requireRole, type Service } from "./core";
import { buildInvoice } from "./invoicesService";

export type SessionInput = Pick<TrainingSession, "trainingId" | "title" | "description" | "startDate" | "endDate" | "location" | "modality" | "capacity" | "trainers" | "price">;

export const createTraining: Service<Omit<Training, "id" | "code">, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.title.trim()) fail("Intitulé requis.");
    const id = uid("trn");
    const code = `FOR-${String(d.trainings.length + 1).padStart(3, "0")}`;
    d.trainings.push({ ...input, id, code });
    return { message: `Formation ${code} ajoutée au catalogue.`, data: id };
  });

export const createSession: Service<SessionInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil"], "gestion des formations");
    if (!input.title.trim()) fail("Titre requis.");
    if (!(input.capacity > 0)) fail("Capacité invalide.");
    if (input.endDate < input.startDate) fail("Dates incohérentes.");
    const id = uid("ses");
    const code = nextCode(d, "session", "SES");
    d.sessions.unshift({ ...input, id, code, participants: [], status: "planifiee", history: [{ date: ctx.now, userId: ctx.user.id, action: "Session créée" }] });
    return { message: `Session ${code} créée.`, data: id };
  });

export const updateSession: Service<{ id: string; patch: Partial<SessionInput> & { status?: TrainingSession["status"] } }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === id));
    if (patch.capacity !== undefined && patch.capacity < s.participants.length) fail(`Capacité inférieure au nombre d'inscrits (${s.participants.length}).`);
    Object.assign(s, patch);
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: patch.status ? `Statut : ${patch.status}` : "Session modifiée" });
    return { message: "Session mise à jour." };
  });

export interface ParticipantFields {
  name: string;
  phone: string;
  /** Vide : le participant paie lui-même. */
  payerClientId?: string;
  email?: string;
  organization?: string;
  profession?: string;
  city?: string;
  amountDue?: number;
  consent?: boolean;
  status?: Participant["status"];
  note?: string;
}

const digits = (x: string) => x.replace(/\D/g, "");
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Doublon : même numéro (8 chiffres ou plus), même e-mail, ou même nom et même numéro. */
function findDuplicate(s: TrainingSession, f: { name: string; phone: string; email?: string }, exceptId?: string) {
  const ph = phoneKey(f.phone);
  const em = (f.email ?? "").trim().toLowerCase();
  return activeParticipants(s).find(
    (p) => p.id !== exceptId && ((ph.length >= 8 && phoneKey(p.phone) === ph) || (!!em && (p.email ?? "").toLowerCase() === em) || (normalize(p.name) === normalize(f.name) && phoneKey(p.phone) === ph)),
  );
}

function checkFields(d: DemoDB, f: ParticipantFields) {
  if (!f.name.trim()) fail("Nom du participant requis.");
  if (digits(f.phone).length < 8 && !(f.email ?? "").trim()) fail(`${f.name} : téléphone (8 chiffres) ou e-mail requis pour pouvoir le joindre.`);
  if (f.email && !EMAIL.test(f.email.trim())) fail(`${f.name} : adresse e-mail invalide.`);
  if (f.payerClientId) must(d.clients.find((c) => c.id === f.payerClientId), "Client payeur introuvable.");
  if (f.amountDue !== undefined && !(f.amountDue >= 0)) fail("Montant dû invalide.");
}

/** Inscription : participant ≠ payeur ; doublons et dépassement de capacité bloqués et signalés. */
export const registerParticipant: Service<ParticipantFields & { sessionId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    if (s.status === "annulee" || s.status === "terminee") fail("Session close aux inscriptions.");
    checkFields(d, input);
    if (findDuplicate(s, input)) fail("Doublon : ce participant est déjà inscrit à cette session.");
    if (activeParticipants(s).length >= s.capacity) {
      s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Tentative de dépassement de capacité (${input.name})` });
      fail(`Capacité maximale atteinte (${s.capacity}). Inscription refusée et tentative signalée.`);
    }
    s.participants.push(newParticipant(input, ctx.now, "saisie"));
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Inscription : ${input.name}` });
    fullCheck(d, ctx, s);
    return { message: "Participant inscrit." };
  });

function newParticipant(f: ParticipantFields, now: string, source: Participant["source"]): Participant {
  return {
    id: uid("par"),
    name: f.name.trim(),
    phone: f.phone.trim(),
    payerClientId: f.payerClientId ?? "",
    registeredAt: now,
    attendance: {},
    source,
    status: f.status ?? "confirme",
    ...(f.email?.trim() ? { email: f.email.trim() } : {}),
    ...(f.organization?.trim() ? { organization: f.organization.trim() } : {}),
    ...(f.profession?.trim() ? { profession: f.profession.trim() } : {}),
    ...(f.city?.trim() ? { city: f.city.trim() } : {}),
    ...(f.amountDue !== undefined ? { amountDue: f.amountDue } : {}),
    ...(f.consent !== undefined ? { consent: f.consent } : {}),
    ...(f.note?.trim() ? { note: f.note.trim() } : {}),
  };
}

function fullCheck(d: DemoDB, ctx: ActionCtx, s: TrainingSession) {
  if (activeParticipants(s).length >= s.capacity && s.status !== "complete") {
    s.status = "complete";
    notify(d, ctx, { title: "Session complète", body: `${s.code} a atteint sa capacité.`, level: "info", link: `/formations/${s.id}` });
  }
}

export const updateParticipant: Service<{ sessionId: string; participantId: string; patch: Partial<ParticipantFields> }> = (db, ctx, { sessionId, participantId, patch }) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === sessionId));
    const p = must(s.participants.find((x) => x.id === participantId), "Participant introuvable.");
    const next = { ...p, ...patch, payerClientId: patch.payerClientId ?? p.payerClientId };
    checkFields(d, { ...next, payerClientId: next.payerClientId || undefined });
    if (findDuplicate(s, next, p.id)) fail("Un autre participant a déjà ce numéro ou cet e-mail.");
    if (p.invoiceId && patch.payerClientId !== undefined && patch.payerClientId !== p.payerClientId) fail("Participant déjà facturé : le payeur ne change plus (avoir puis nouvelle facture).");
    if (p.status === "desiste" && patch.status && patch.status !== "desiste" && activeParticipants(s).length >= s.capacity) fail(`Capacité maximale atteinte (${s.capacity}).`);
    Object.assign(p, patch);
    if (patch.status === "desiste" && s.status === "complete") s.status = "ouverte";
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: patch.status === "desiste" ? `Désistement : ${p.name}` : patch.status === "confirme" ? `Inscription confirmée : ${p.name}` : `Fiche modifiée : ${p.name}` });
    fullCheck(d, ctx, s);
    return { message: "Participant mis à jour." };
  });

/**
 * Import des réponses d'un formulaire d'inscription (Google Forms, tableau collé ou fichier CSV).
 * Les doublons sont ignorés ; au-delà de la capacité, rien n'est ajouté en silence : le reste est signalé.
 */
export const importParticipants: Service<{ sessionId: string; rows: RosterRow[]; status: "preinscrit" | "confirme" }, { added: number; duplicates: number; invalid: string[]; overCapacity: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    if (s.status === "annulee" || s.status === "terminee") fail("Session close aux inscriptions.");
    if (input.rows.length > 1000) fail("1 000 lignes au plus par import.");
    let added = 0, duplicates = 0, overCapacity = 0;
    const invalid: string[] = [];
    for (const r of input.rows) {
      const f: ParticipantFields = { ...r, status: input.status };
      if (!f.name.trim() && !f.phone.trim() && !f.email?.trim()) continue;
      try {
        checkFields(d, f);
      } catch (e) {
        invalid.push((e as Error).message);
        continue;
      }
      if (findDuplicate(s, f)) {
        duplicates++;
        continue;
      }
      if (activeParticipants(s).length >= s.capacity) {
        overCapacity++;
        continue;
      }
      s.participants.push(newParticipant(f, ctx.now, "formulaire"));
      added++;
    }
    if (!added && !duplicates && !overCapacity && !invalid.length) fail("Aucune ligne à importer.");
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Import du formulaire : ${added} ajouté(s), ${duplicates} déjà inscrit(s)${overCapacity ? `, ${overCapacity} au-delà de la capacité` : ""}${invalid.length ? `, ${invalid.length} ligne(s) incomplète(s)` : ""}` });
    audit(d, ctx, { module: "Formations", action: "Import des inscriptions", target: s.code, newValue: `${added} ajouté(s)` });
    fullCheck(d, ctx, s);
    const msg = [`${added} participant(s) ajouté(s)`, duplicates && `${duplicates} déjà inscrit(s), ignoré(s)`, overCapacity && `${overCapacity} non ajouté(s) : capacité de ${s.capacity} atteinte`, invalid.length && `${invalid.length} ligne(s) sans nom ou sans contact`].filter(Boolean).join(" · ");
    return { message: msg + ".", data: { added, duplicates, invalid, overCapacity } };
  });

/** Trace une tentative de dépassement de capacité (journal + notification). */
export const signalCapacityAttempt: Service<{ sessionId: string; name: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Tentative de dépassement de capacité refusée (${input.name || "participant"})` });
    notify(d, ctx, { title: "Dépassement de capacité", body: `${s.code} : tentative d'inscription au-delà de ${s.capacity} places.`, level: "alerte", link: `/formations/${s.id}` });
    audit(d, ctx, { module: "Formations", action: "Tentative de dépassement de capacité", target: s.code, newValue: input.name, decision: "Refusée" });
  });

export const removeParticipant: Service<{ sessionId: string; participantId: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    const p = must(s.participants.find((x) => x.id === input.participantId));
    if (p.invoiceId) fail("Participant déjà facturé : émettez un avoir avant de le retirer.");
    if (d.payments.some((x) => x.training?.participantId === p.id)) fail("Ce participant a déjà payé : marquez-le « désisté » (le paiement reste tracé) au lieu de le supprimer.");
    s.participants = s.participants.filter((x) => x.id !== p.id);
    if (s.status === "complete") s.status = "ouverte";
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Désinscription : ${p.name}` });
    return { message: "Participant retiré." };
  });

export const toggleAttendance: Service<{ sessionId: string; participantId: string; date: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    const p = must(s.participants.find((x) => x.id === input.participantId));
    p.attendance[input.date] = !p.attendance[input.date];
  });

/**
 * Fiche client du payeur : le client choisi, ou le participant lui-même (fiche retrouvée par son numéro,
 * sinon créée à compléter). Utilisé à la facturation et au premier paiement.
 */
export function ensurePayer(d: DemoDB, ctx: ActionCtx, p: Participant): Client {
  if (p.payerClientId) return must(d.clients.find((c) => c.id === p.payerClientId), "Client payeur introuvable.");
  const key = phoneKey(p.phone);
  let c = key.length >= 8 ? d.clients.find((x) => !x.isWalkIn && x.status === "actif" && phoneKey(x.phone) === key) : undefined;
  if (!c) {
    if (digits(p.phone).length < 8) fail(`${p.name} : ajoutez son numéro de téléphone pour créer sa fiche client.`);
    const day = ctx.now.slice(0, 10);
    c = {
      id: uid("cli"), code: nextCode(d, "client", "CLI"), type: "particulier", name: p.name, phoneCode: "+225", phone: p.phone, email: p.email ?? "", address: "", city: p.city ?? "",
      contacts: [], commPrefs: { sms: true, whatsapp: true, email: !!p.email, call: true }, segment: "professionnel", payerName: p.name, payerTaxId: "", notes: [], status: "actif",
      establishmentId: ctx.establishmentId, createdAt: day, lastActivityAt: day, incomplete: true, acquisition: "Formation",
    } as Client;
    d.clients.unshift(c);
    audit(d, ctx, { module: "Clients", action: "Fiche créée depuis une formation", target: `${c.code} — ${c.name}` });
  }
  p.payerClientId = c.id;
  return c;
}

/**
 * Facture (FNE) des participants d'un même payeur via le module financier commun.
 * `participantIds` : seulement ces participants (ex. un participant qui paie lui-même).
 */
export const invoiceSessionPayer: Service<{ sessionId: string; payerClientId?: string; participantIds?: string[] }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    const toBill = activeParticipants(s).filter((p) => !p.invoiceId && participantDue(s, p) > 0 && (input.participantIds ? input.participantIds.includes(p.id) : p.payerClientId === input.payerClientId));
    if (!toBill.length) fail("Aucun participant non facturé pour ce payeur.");
    const payers = new Set(toBill.map((p) => ensurePayer(d, ctx, p).id));
    if (payers.size > 1) fail("Ces participants n'ont pas le même payeur : facturez-les séparément.");
    const payerId = [...payers][0]!;
    const same = toBill.every((p) => participantDue(s, p) === participantDue(s, toBill[0]!));
    const lines: InvoiceLine[] = same
      ? [{ id: uid("il"), label: `Formation : ${s.title} (${toBill.map((p) => p.name).join(", ")})`, kind: "service", qty: toBill.length, unitPrice: participantDue(s, toBill[0]!), discountPct: 0, source: { kind: "formation", id: s.id, label: s.code } }]
      : toBill.map((p) => ({ id: uid("il"), label: `Formation : ${s.title} — ${p.name}`, kind: "service", qty: 1, unitPrice: participantDue(s, p), discountPct: 0, source: { kind: "formation" as const, id: s.id, label: s.code } }));
    const invId = buildInvoice(d, ctx, { clientId: payerId, lines, notes: `Session ${s.code}`, floorsApproved: true });
    toBill.forEach((p) => (p.invoiceId = invId));
    audit(d, ctx, { module: "Formations", action: "Facturation de participants", target: s.code, newValue: `${toBill.length} participant(s)` });
    return { message: `Facture brouillon créée pour ${toBill.length} participant(s). Validez-la pour la transmettre à la FNE ; les avances déjà reçues s'y affecteront.`, data: invId };
  });

/* ---------------- Liens, ressources, dépenses, suivi des contacts ---------------- */

const HTTPS = /^https:\/\/[^\s]+$/i;

export const setSessionLinks: Service<{ sessionId: string; formUrl: string; sheetUrl: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    for (const u of [input.formUrl, input.sheetUrl]) if (u.trim() && !HTTPS.test(u.trim())) fail("Les liens doivent commencer par https://");
    s.formUrl = input.formUrl.trim() || undefined;
    s.sheetUrl = input.sheetUrl.trim() || undefined;
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: "Liens d'inscription mis à jour" });
    return { message: "Liens enregistrés." };
  });

export const saveSessionResources: Service<{ sessionId: string; resources: TrainingResource[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    const list = input.resources.filter((r) => r.title.trim() || r.url.trim());
    if (list.length > 40) fail("40 ressources au plus.");
    for (const r of list) {
      if (!r.title.trim()) fail("Chaque ressource a besoin d'un titre.");
      if (!HTTPS.test(r.url.trim())) fail(`« ${r.title} » : le lien doit commencer par https://`);
    }
    s.resources = list.map((r) => ({ id: r.id || uid("res"), title: r.title.trim(), url: r.url.trim(), when: r.when, ...(r.note?.trim() ? { note: r.note.trim() } : {}) }));
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Ressources : ${s.resources.length}` });
    return { message: "Ressources enregistrées." };
  });

export const saveSessionCosts: Service<{ sessionId: string; costs: TrainingCost[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    const list = input.costs.filter((c) => c.label.trim() || c.amount);
    for (const c of list) {
      if (!c.label.trim()) fail("Chaque dépense a besoin d'un libellé.");
      if (!(c.amount >= 0)) fail(`« ${c.label} » : montant invalide.`);
    }
    s.costs = list.map((c) => ({ id: c.id || uid("cst"), label: c.label.trim(), amount: Math.round(c.amount) }));
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: "Budget de la session mis à jour" });
    return { message: "Dépenses de la session enregistrées." };
  });

export const logTrainingContact: Service<{ sessionId: string; participantId: string; channel: TrainingContact["channel"]; note: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    const p = must(s.participants.find((x) => x.id === input.participantId), "Participant introuvable.");
    if (!input.note.trim()) fail("Notez l'objet de l'échange.");
    (p.contacts ??= []).push({ id: uid("tct"), date: ctx.now, channel: input.channel, note: input.note.trim(), byId: ctx.user.id });
    return { message: "Échange noté." };
  });

/** Trace un message groupé : un contact par destinataire, et la campagne dans la session. */
export const logTrainingCampaign: Service<{ sessionId: string; audience: string; template: string; recipients: string[]; channel: TrainingContact["channel"] }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId));
    if (!input.template.trim()) fail("Le message est vide.");
    const recips = s.participants.filter((p) => input.recipients.includes(p.id));
    if (!recips.length) fail("Aucun destinataire.");
    const id = uid("cmp");
    (s.campaigns ??= []).unshift({ id, date: ctx.now, byId: ctx.user.id, audience: input.audience, template: input.template, recipients: recips.map((p) => p.id) });
    for (const p of recips) (p.contacts ??= []).push({ id: uid("tct"), date: ctx.now, channel: input.channel, note: `Message groupé : ${input.audience}`, byId: ctx.user.id, campaignId: id });
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Message groupé (${input.audience}) : ${recips.length} destinataire(s)` });
    return { message: `Envoi noté pour ${recips.length} participant(s).`, data: id };
  });
