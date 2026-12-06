/**
 * Formations : soldes des participants, bilan d'une session, import des réponses d'un formulaire,
 * messages personnalisés et annuaire des contacts. Fonctions pures, sans écran.
 */
import { phoneKey } from "./clientActivity";
import { normalize } from "./format";
import type { DemoDB, Participant, Payment, TrainingSession } from "./types";

export const activeParticipants = (s: TrainingSession) => s.participants.filter((p) => p.status !== "desiste");

/** Montant dû par un participant (tarif de la session sauf montant particulier). */
export const participantDue = (s: TrainingSession, p: Participant) => (p.status === "desiste" ? 0 : Math.max(0, p.amountDue ?? s.price));

/** Paiements enregistrés pour ce participant. */
export const participantPayments = (db: DemoDB, p: Participant): Payment[] => db.payments.filter((x) => x.training?.participantId === p.id);

/**
 * Montant payé : paiements « formation » du participant, plus sa part des règlements
 * faits directement sur la facture de son payeur (anciennes factures groupées).
 */
export function participantPaid(db: DemoDB, s: TrainingSession, p: Participant): number {
  const tagged = participantPayments(db, p).reduce((t, x) => t + x.amount, 0);
  if (!p.invoiceId) return tagged;
  const onInvoice = db.payments.filter((x) => !x.training).flatMap((x) => x.allocations.filter((a) => a.invoiceId === p.invoiceId)).reduce((t, a) => t + a.amount, 0);
  const sharers = s.participants.filter((x) => x.invoiceId === p.invoiceId && x.status !== "desiste");
  const totalDue = sharers.reduce((t, x) => t + participantDue(s, x), 0) || 1;
  return tagged + Math.round((onInvoice * participantDue(s, p)) / totalDue);
}

export type PayState = "solde" | "partiel" | "impaye" | "gratuit" | "trop_percu";
export const PAY_STATE: Record<PayState, { label: string; chip: string }> = {
  solde: { label: "Soldé", chip: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" },
  partiel: { label: "Avance", chip: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300" },
  impaye: { label: "Rien payé", chip: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" },
  gratuit: { label: "Gratuit", chip: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300" },
  trop_percu: { label: "Trop-perçu", chip: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
};

export function participantBalance(db: DemoDB, s: TrainingSession, p: Participant) {
  const due = participantDue(s, p);
  const paid = participantPaid(db, s, p);
  const rest = due - paid;
  const state: PayState = due === 0 ? (paid > 0 ? "trop_percu" : "gratuit") : rest <= 0 ? (rest < 0 ? "trop_percu" : "solde") : paid > 0 ? "partiel" : "impaye";
  return { due, paid, rest: Math.max(0, rest), state };
}

/** Bilan d'une session : attendu, encaissé, reste, dépenses, résultat. */
export function sessionTotals(db: DemoDB, s: TrainingSession) {
  const parts = activeParticipants(s);
  const rows = parts.map((p) => ({ p, ...participantBalance(db, s, p) }));
  const expected = rows.reduce((t, r) => t + r.due, 0);
  const paid = rows.reduce((t, r) => t + r.paid, 0);
  const rest = rows.reduce((t, r) => t + r.rest, 0);
  const costs = (s.costs ?? []).reduce((t, c) => t + c.amount, 0);
  const byMethod: Record<string, number> = {};
  for (const p of parts) for (const x of participantPayments(db, p)) byMethod[x.method] = (byMethod[x.method] ?? 0) + x.amount;
  return {
    count: parts.length,
    confirmed: parts.filter((p) => p.status !== "preinscrit").length,
    settled: rows.filter((r) => r.state === "solde" || r.state === "trop_percu" || r.state === "gratuit").length,
    expected,
    paid,
    rest,
    costs,
    result: paid - costs,
    expectedResult: expected - costs,
    byMethod,
  };
}

/* ---------------- Import des réponses d'un formulaire ---------------- */

export type RosterField = "name" | "firstName" | "lastName" | "phone" | "email" | "organization" | "profession" | "city" | "consent" | "ignore";
export const ROSTER_FIELDS: { value: RosterField; label: string }[] = [
  { value: "ignore", label: "— ne pas importer —" },
  { value: "name", label: "Nom complet" },
  { value: "lastName", label: "Nom" },
  { value: "firstName", label: "Prénom(s)" },
  { value: "phone", label: "Téléphone / WhatsApp" },
  { value: "email", label: "E-mail" },
  { value: "organization", label: "Structure / clinique / ferme" },
  { value: "profession", label: "Profession / fonction" },
  { value: "city", label: "Ville / commune" },
  { value: "consent", label: "Accepte les messages" },
];

/** Lit un tableau collé (copié depuis Google Sheets) ou un fichier CSV exporté. */
export function parseTable(text: string): string[][] {
  const src = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim();
  if (!src) return [];
  const first = src.split("\n")[0] ?? "";
  const sep = first.includes("\t") ? "\t" : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((r) => r.some((c) => c));
}

/** Devine le contenu de chaque colonne d'après son titre (questions habituelles d'un formulaire d'inscription). */
export function guessField(header: string): RosterField {
  const h = normalize(header);
  if (/horodat|timestamp|date et heure/.test(h)) return "ignore";
  if (/mail|courriel/.test(h)) return "email";
  if (/whatsapp|telephone|\btel\b|numero|contact|phone|mobile/.test(h)) return "phone";
  if (/accept|consent|autoris|recevoir/.test(h)) return "consent";
  if (/prenom/.test(h) && !/nom et|nom &|nom,|nom complet/.test(h)) return "firstName";
  if (/nom et prenom|nom & prenom|nom complet|full name|nom prenom|identite/.test(h)) return "name";
  if (/^nom\b|^name|nom de famille|last name/.test(h)) return "lastName";
  if (/structure|clinique|cabinet|entreprise|ferme|etablissement|organisation|ecole|universite|societe/.test(h)) return "organization";
  if (/profession|fonction|metier|poste|statut|qualite|specialite/.test(h)) return "profession";
  if (/ville|commune|localite|region|residence/.test(h)) return "city";
  return "ignore";
}

export interface RosterRow {
  name: string;
  phone: string;
  email: string;
  organization: string;
  profession: string;
  city: string;
  consent?: boolean;
}

/** Transforme les lignes du tableau en participants, d'après la correspondance des colonnes. */
export function rosterRows(table: string[][], mapping: RosterField[]): RosterRow[] {
  return table.slice(1).map((r) => {
    const get = (f: RosterField) => mapping.map((m, i) => (m === f ? r[i] ?? "" : "")).filter(Boolean).join(" ").trim();
    const consentRaw = normalize(get("consent"));
    return {
      name: get("name") || [get("lastName"), get("firstName")].filter(Boolean).join(" "),
      phone: get("phone"),
      email: get("email"),
      organization: get("organization"),
      profession: get("profession"),
      city: get("city"),
      consent: consentRaw ? /^(oui|yes|o|y|1|true|j.accepte|accepte|d.accord)/.test(consentRaw) : undefined,
    };
  });
}

/* ---------------- Messages personnalisés ---------------- */

export const MESSAGE_VARS: { key: string; label: string }[] = [
  { key: "{nom}", label: "nom complet" },
  { key: "{prenom}", label: "prénom(s) (ce qui suit le nom de famille)" },
  { key: "{formation}", label: "titre de la session" },
  { key: "{date}", label: "dates" },
  { key: "{lieu}", label: "lieu" },
  { key: "{montant}", label: "montant dû" },
  { key: "{paye}", label: "déjà payé" },
  { key: "{reste}", label: "reste à payer" },
  { key: "{ressources}", label: "liste des ressources choisies" },
  { key: "{formulaire}", label: "lien du formulaire" },
  { key: "{clinique}", label: "nom de la clinique" },
];

export const firstNames = (name: string) => {
  const w = name.trim().split(/\s+/);
  return w.length > 1 ? w.slice(1).join(" ") : w[0] ?? "";
};

export function fillTemplate(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in vars ? vars[k]! : m));
}

/* ---------------- Annuaire des participants ---------------- */

export interface DirectoryEntry {
  key: string;
  name: string;
  phone: string;
  email: string;
  organization: string;
  profession: string;
  city: string;
  consent: boolean;
  sessions: { sessionId: string; code: string; title: string; date: string; participantId: string; due: number; paid: number; status?: Participant["status"] }[];
  paid: number;
  rest: number;
  lastContact?: string;
}

/** Une personne par numéro de téléphone (ou e-mail), toutes sessions confondues. */
export function trainingDirectory(db: DemoDB): DirectoryEntry[] {
  const map = new Map<string, DirectoryEntry>();
  const sessions = [...db.sessions].sort((a, b) => a.startDate.localeCompare(b.startDate));
  for (const s of sessions)
    for (const p of s.participants) {
      const key = phoneKey(p.phone) || normalize(p.email ?? "") || `${s.id}:${p.id}`;
      const b = participantBalance(db, s, p);
      const e = map.get(key) ?? { key, name: p.name, phone: p.phone, email: "", organization: "", profession: "", city: "", consent: false, sessions: [], paid: 0, rest: 0 };
      e.name = p.name || e.name;
      e.email = p.email || e.email;
      e.organization = p.organization || e.organization;
      e.profession = p.profession || e.profession;
      e.city = p.city || e.city;
      e.consent = e.consent || !!p.consent;
      e.sessions.push({ sessionId: s.id, code: s.code, title: s.title, date: s.startDate, participantId: p.id, due: b.due, paid: b.paid, status: p.status });
      e.paid += b.paid;
      e.rest += b.rest;
      const last = (p.contacts ?? []).map((c) => c.date).sort().pop();
      if (last && (!e.lastContact || last > e.lastContact)) e.lastContact = last;
      map.set(key, e);
    }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Export CSV compatible Google Contacts (Name, Phone, E-mail, Organization, Notes, Labels). */
export function directoryCsv(rows: DirectoryEntry[]): string {
  const esc = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const head = ["Name", "Phone 1 - Value", "E-mail 1 - Value", "Organization 1 - Name", "Organization 1 - Title", "Notes", "Labels"];
  const lines = rows.map((r) =>
    [r.name, r.phone, r.email, r.organization, r.profession, `Formations : ${r.sessions.map((x) => x.code).join(", ")}${r.city ? ` · ${r.city}` : ""}`, "Formations Cliva"].map(esc).join(","),
  );
  return [head.join(","), ...lines].join("\n");
}
