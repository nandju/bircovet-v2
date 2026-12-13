/**
 * Reprise des anciens dossiers (avant l'usage de Cliva) : client, animaux, lien du dossier scanné et consultations
 * antérieures. Les consultations reprises sont validées, marquées « reprise » et hors comptabilité : elles ne créent
 * ni facture, ni encaissement, ni sortie de stock ; leur montant éventuel n'est qu'une estimation de ce que le client a dépensé.
 */
import { uid } from "../format";
import type { Consultation, Patient } from "../types";
import { audit, fail, must, nextCode, produce, requireRole, type Service } from "./core";
import { addMinimalClient } from "./quickRegisterService";

export interface LegacyAnimal {
  /** Animal existant, ou nouvel animal (ref libre utilisée par les visites). */
  id?: string;
  ref: string;
  name: string;
  species: string;
  breed?: string;
  sex?: Patient["sex"];
  birthDate?: string;
}
export interface LegacyVisit {
  animalRef: string;
  date: string;
  reason: string;
  diagnosis?: string;
  treatment?: string;
  amount?: number;
}
export interface LegacyInput {
  clientId?: string;
  client?: { name: string; phone: string; address?: string; city?: string };
  archiveUrl?: string;
  archiveNote?: string;
  /** Date de bascule : les visites reprises sont antérieures. */
  before?: string;
  animals: LegacyAnimal[];
  visits: LegacyVisit[];
}

export const isLegacy = (c: Pick<Consultation, "legacy">) => !!c.legacy;

export const importLegacyRecord: Service<LegacyInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "gerant", "vet", "vet_consultant", "accueil", "assistant"], "reprise des dossiers");
    const url = input.archiveUrl?.trim();
    if (url && !/^https:\/\//.test(url)) fail("Le lien du dossier doit commencer par https://");
    const client = input.clientId ? must(d.clients.find((c) => c.id === input.clientId), "Client introuvable.") : addMinimalClient(d, ctx, input.client);
    if (!input.clientId && input.client) {
      client.address = input.client.address?.trim() ?? client.address;
      client.city = input.client.city?.trim() ?? client.city;
    }
    if (url) client.archive = { url, note: input.archiveNote?.trim() || undefined, before: input.before || undefined };
    const day = ctx.now.slice(0, 10);
    const ids = new Map<string, string>();
    for (const a of input.animals) {
      if (a.id) {
        const p = must(d.patients.find((x) => x.id === a.id && x.ownerId === client.id), "Animal introuvable chez ce client.");
        ids.set(a.ref, p.id);
        continue;
      }
      if (!a.name.trim() || !a.species) fail("Chaque animal a un nom et une espèce.");
      const pid = uid("pat");
      d.patients.unshift({ id: pid, code: nextCode(d, "patient", "PAT"), name: a.name.trim(), species: a.species, breed: a.breed?.trim() ?? "", sex: a.sex ?? "inconnu", birthDate: a.birthDate ?? "", chip: "", passport: "", insurance: "", color: "", ownerId: client.id, ownerHistory: [{ clientId: client.id, from: day, reason: "Reprise du dossier papier" }], allergies: [], alerts: [], vitalStatus: "vivant", vitals: [], vaccinations: [], notes: [], photos: [], exams: [], archived: false, createdAt: day, incomplete: true } as unknown as Patient);
      ids.set(a.ref, pid);
    }
    let n = 0;
    for (const v of input.visits) {
      if (!v.reason.trim() && !v.diagnosis?.trim()) continue;
      const pid = must(ids.get(v.animalRef), "Visite : animal inconnu.");
      if (!/^\d{4}-\d{2}-\d{2}/.test(v.date)) fail("Date de visite invalide.");
      if (v.date.slice(0, 10) > day) fail("Une visite reprise ne peut pas être dans le futur.");
      if (v.amount != null && v.amount < 0) fail("Montant invalide.");
      d.consultations.unshift({
        id: uid("con"), code: nextCode(d, "consultation", "CONS"), establishmentId: ctx.establishmentId, clientId: client.id, patientId: pid, date: `${v.date.slice(0, 10)}T09:00:00`,
        reason: v.reason.trim() || "Visite (dossier papier)", anamnesis: "", exam: "", hypotheses: "", diagnosis: v.diagnosis?.trim() ?? "", complementaryExams: "", carePlan: v.treatment?.trim() ?? "", observations: "Reprise du dossier papier.",
        vetId: ctx.user.id, authorId: ctx.user.id, status: "valide", validatedById: ctx.user.id, validatedAt: ctx.now, financialStatus: "facture", acts: [],
        legacy: { amount: v.amount && v.amount > 0 ? Math.round(v.amount) : undefined, source: url ? "Drive" : "papier" },
      } as Consultation);
      n++;
    }
    audit(d, ctx, { module: "Clients", action: "Reprise de dossier", target: client.name, newValue: `${input.animals.filter((a) => !a.id).length} animal(aux), ${n} visite(s)` });
    return { message: `Dossier de ${client.name} repris : ${n} visite(s) antérieure(s) enregistrée(s), hors comptabilité.`, data: client.id };
  });

/** Lien du dossier scanné, sur la fiche du client ou de l'animal. */
export const setArchiveLink: Service<{ kind: "client" | "patient"; id: string; url: string; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const url = input.url.trim();
    if (url && !/^https:\/\//.test(url)) fail("Le lien doit commencer par https://");
    const t = input.kind === "client" ? must(d.clients.find((c) => c.id === input.id)) : must(d.patients.find((p) => p.id === input.id));
    t.archive = url ? { url, note: input.note?.trim() || undefined, before: t.archive?.before } : undefined;
    audit(d, ctx, { module: "Clients", action: url ? "Lien du dossier ancien" : "Lien du dossier ancien retiré", target: t.name });
    return { message: url ? "Lien du dossier ancien enregistré." : "Lien retiré." };
  });

/** Dépenses antérieures estimées d'un client (visites reprises), hors chiffre d'affaires. */
export function legacySpend(db: { consultations: Consultation[] }, clientId: string) {
  const list = db.consultations.filter((c) => c.clientId === clientId && c.legacy);
  const withAmount = list.filter((c) => c.legacy?.amount);
  const total = withAmount.reduce((s, c) => s + (c.legacy!.amount ?? 0), 0);
  return { visits: list.length, total, average: withAmount.length ? Math.round(total / withAmount.length) : 0 };
}
