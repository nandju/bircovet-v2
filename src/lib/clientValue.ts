/**
 * Valeur des clients et des animaux : chiffre d'affaires, nombre de factures, panier moyen, régularité,
 * et classement (A : les clients qui font 80 % du chiffre d'affaires, B : les 15 % suivants, C : le reste).
 *
 * Chiffre d'affaires = factures validées, moins les avoirs (hors pro forma et brouillons).
 * Pour un animal, seules les lignes rattachées à ses consultations et hospitalisations comptent
 * (une vente au comptoir n'est pas liée à un animal précis).
 */
import { docTotal, invoiceCredited, invoicePaid, isActiveInvoice } from "./calc";
import { addDays } from "./format";
import type { DemoDB, Invoice } from "./types";

export type ValueSegment = "A" | "B" | "C";
export type ValueTag = "nouveau" | "fidele" | "a_relancer" | "endormi";
export const TAG_LABEL: Record<ValueTag, string> = { nouveau: "Nouveau", fidele: "Fidèle", a_relancer: "À relancer", endormi: "Endormi" };
export const SEGMENT_HINT: Record<ValueSegment, string> = {
  A: "Les clients qui font 80 % du chiffre d'affaires",
  B: "Les 15 % suivants",
  C: "Le reste",
};

const netOf = (db: DemoDB, inv: Invoice) => Math.max(0, docTotal(inv.lines) - invoiceCredited(db, inv.id));
const isSale = (inv: Invoice) => inv.kind === "facture" && isActiveInvoice(inv);
const monthsBetween = (a: string, b: string) => Math.max(1, (new Date(b.slice(0, 10)).getTime() - new Date(a.slice(0, 10)).getTime()) / (30.44 * 86400_000));

export interface ValueSummary {
  revenue: number;
  invoices: number;
  avgBasket: number;
  paid: number;
  firstDate?: string;
  lastDate?: string;
  /** Factures par mois depuis la première visite (sur la période). */
  perMonth: number;
  /** Chiffre d'affaires de toute la relation (toutes périodes). */
  lifetime: number;
  lifetimeInvoices: number;
}

function summarize(db: DemoDB, invs: Invoice[], amount: (i: Invoice) => number, since: string | undefined, today: string): ValueSummary {
  const all = invs.filter((i) => amount(i) > 0).sort((a, b) => a.date.localeCompare(b.date));
  const inPeriod = since ? all.filter((i) => i.date.slice(0, 10) >= since) : all;
  const revenue = inPeriod.reduce((s, i) => s + amount(i), 0);
  const first = all[0]?.date;
  const start = since && first && first < since ? since : first;
  return {
    revenue,
    invoices: inPeriod.length,
    avgBasket: inPeriod.length ? Math.round(revenue / inPeriod.length) : 0,
    paid: inPeriod.reduce((s, i) => s + Math.min(amount(i), invoicePaid(db, i.id)), 0),
    firstDate: first,
    lastDate: all[all.length - 1]?.date,
    perMonth: inPeriod.length && start ? Math.round((inPeriod.length / monthsBetween(start, today)) * 10) / 10 : 0,
    lifetime: all.reduce((s, i) => s + amount(i), 0),
    lifetimeInvoices: all.length,
  };
}

export const sinceFor = (today: string, months: number | null) => (months ? addDays(today, -Math.round(months * 30.44)) : undefined);

export function clientValue(db: DemoDB, clientId: string, today: string, months: number | null = 12): ValueSummary {
  const invs = db.invoices.filter((i) => i.clientId === clientId && isSale(i));
  return summarize(db, invs, (i) => netOf(db, i), sinceFor(today, months), today);
}

/** Montant d'une facture rattaché à un animal (lignes issues de ses consultations et hospitalisations). */
function patientShare(db: DemoDB, inv: Invoice, patientId: string) {
  const own = inv.lines.filter((l) => {
    if (!l.source) return false;
    if (l.source.kind === "consultation") return db.consultations.find((c) => c.id === l.source!.id)?.patientId === patientId;
    if (l.source.kind === "hospitalisation") return db.hospitalizations.find((h) => h.id === l.source!.id)?.patientId === patientId;
    return false;
  });
  if (!own.length) return 0;
  const gross = docTotal(inv.lines);
  const share = docTotal(own);
  // Avoir éventuel réparti au prorata.
  return gross > 0 ? Math.round(share * (netOf(db, inv) / gross)) : 0;
}

export function patientValue(db: DemoDB, patientId: string, today: string, months: number | null = 12): ValueSummary {
  const p = db.patients.find((x) => x.id === patientId);
  const invs = p ? db.invoices.filter((i) => i.clientId === p.ownerId && isSale(i)) : [];
  return summarize(db, invs, (i) => patientShare(db, i, patientId), sinceFor(today, months), today);
}

function tagsOf(v: ValueSummary, today: string): ValueTag[] {
  const t: ValueTag[] = [];
  if (v.firstDate && v.firstDate.slice(0, 10) >= addDays(today, -90)) t.push("nouveau");
  if (v.invoices >= 4) t.push("fidele");
  if (v.lastDate && v.lastDate.slice(0, 10) < addDays(today, -365)) t.push("endormi");
  else if (v.lastDate && v.lastDate.slice(0, 10) < addDays(today, -180)) t.push("a_relancer");
  return t;
}

/** Classement ABC : trie par chiffre d'affaires et coupe à 80 % puis 95 % du cumul. */
function abc<T extends { value: ValueSummary }>(rows: T[]): (T & { segment: ValueSegment; share: number; rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.value.revenue - a.value.revenue || b.value.invoices - a.value.invoices);
  const total = sorted.reduce((s, r) => s + r.value.revenue, 0);
  let cum = 0;
  return sorted.map((r, i) => {
    const before = cum;
    cum += r.value.revenue;
    const segment: ValueSegment = total <= 0 || r.value.revenue <= 0 ? "C" : before / total < 0.8 ? "A" : before / total < 0.95 ? "B" : "C";
    return { ...r, segment, share: total ? r.value.revenue / total : 0, rank: i + 1 };
  });
}

export function rankClients(db: DemoDB, today: string, months: number | null = 12) {
  const rows = db.clients
    .filter((c) => c.status !== "archive")
    .map((c) => {
      const value = clientValue(db, c.id, today, months);
      return { client: c, value, patients: db.patients.filter((p) => p.ownerId === c.id && p.vitalStatus === "vivant").length, tags: tagsOf(value, today) };
    })
    .filter((r) => r.value.lifetimeInvoices > 0);
  return abc(rows);
}

export function rankPatients(db: DemoDB, today: string, months: number | null = 12) {
  const rows = db.patients
    .map((p) => {
      const value = patientValue(db, p.id, today, months);
      return { patient: p, value, tags: tagsOf(value, today) };
    })
    .filter((r) => r.value.lifetimeInvoices > 0);
  return abc(rows);
}

/** Rang et segment d'un client dans le classement (null s'il n'a encore rien acheté). */
export function clientRank(db: DemoDB, clientId: string, today: string, months: number | null = 12) {
  const all = rankClients(db, today, months);
  const r = all.find((x) => x.client.id === clientId);
  return r ? { rank: r.rank, of: all.length, segment: r.segment, share: r.share, tags: r.tags } : null;
}
