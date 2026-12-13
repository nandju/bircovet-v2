/**
 * Indicateurs d'une période (jour, semaine, mois) comparés à la période précédente de même longueur :
 * valeur, variation en %, sens (hausse ou baisse) et lecture (bonne ou mauvaise nouvelle).
 */
import { docTotal, invoiceBalance, isActiveInvoice } from "./calc";
import { addDays } from "./format";
import type { DemoDB } from "./types";

export type PeriodKind = "jour" | "semaine" | "mois";

export function periodRange(kind: PeriodKind, day: string): { from: string; to: string; prevFrom: string; prevTo: string; label: string; vs: string } {
  if (kind === "jour") return { from: day, to: day, prevFrom: addDays(day, -1), prevTo: addDays(day, -1), label: "la veille", vs: "à la veille" };
  if (kind === "semaine") {
    const d = new Date(`${day}T00:00:00Z`);
    const back = (d.getUTCDay() + 6) % 7; // lundi
    const from = addDays(day, -back);
    return { from, to: addDays(from, 6), prevFrom: addDays(from, -7), prevTo: addDays(from, -1), label: "la semaine précédente", vs: "à la semaine précédente" };
  }
  const from = `${day.slice(0, 7)}-01`;
  const next = new Date(`${from}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const to = addDays(next.toISOString().slice(0, 10), -1);
  const prev = new Date(`${from}T00:00:00Z`);
  prev.setUTCMonth(prev.getUTCMonth() - 1);
  const prevFrom = prev.toISOString().slice(0, 10);
  return { from, to, prevFrom, prevTo: addDays(from, -1), label: "le mois précédent", vs: "au mois précédent" };
}

export interface Kpi {
  key: string;
  label: string;
  value: number;
  prev: number;
  money?: boolean;
  /** Une hausse est-elle une bonne nouvelle ? (faux pour les impayés, les pertes…) */
  upIsGood: boolean;
  /** Variation en % (null si la période précédente est à zéro). */
  pct: number | null;
}

function measure(db: DemoDB, from: string, to: string, est?: string) {
  const inR = (d?: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
  const site = (e?: string) => !est || !e || e === est;
  const pays = db.payments.filter((p) => inR(p.date) && (!est || db.accounts.find((a) => a.id === p.accountId)?.establishmentId === est));
  const inv = db.invoices.filter((i) => i.kind === "facture" && isActiveInvoice(i) && inR(i.date) && site(i.establishmentId));
  const counter = inv.filter((i) => i.channel === "comptoir");
  const cons = db.consultations.filter((c) => !c.legacy && inR(c.date) && site(c.establishmentId));
  const receipts = pays.reduce((s, p) => s + p.amount, 0);
  const invoiced = inv.reduce((s, i) => s + docTotal(i.lines), 0);
  const unpaid = inv.reduce((s, i) => s + Math.max(0, invoiceBalance(db, i)), 0);
  const losses = db.movements.filter((m) => inR(m.date) && m.type === "perte" && (!est || m.establishmentId === est)).length;
  return {
    receipts,
    invoiced,
    consultations: cons.length,
    newClients: db.clients.filter((c) => inR(c.createdAt) && !c.isWalkIn).length,
    counterSales: counter.length,
    basket: counter.length ? counter.reduce((s, i) => s + docTotal(i.lines), 0) / counter.length : 0,
    vaccinations: db.patients.reduce((s, p) => s + (p.vaccinations ?? []).filter((v) => inR(v.date)).length, 0),
    hospitalisations: (db.hospitalizations ?? []).filter((h) => inR(h.admittedAt)).length,
    unpaid,
    losses,
  };
}

export function periodKpis(db: DemoDB, kind: PeriodKind, day: string, est?: string): { range: ReturnType<typeof periodRange>; kpis: Kpi[] } {
  const full = periodRange(kind, day);
  // Période en cours : on s'arrête au jour choisi et on compare au même nombre de jours de la période précédente.
  const span = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${full.from}T00:00:00Z`)) / 86400000);
  const range = kind !== "jour" && day < full.to ? { ...full, to: day, prevTo: addDays(full.prevFrom, span), label: `${full.label} à la même date`, vs: `${full.vs} à la même date` } : full;
  const a = measure(db, range.from, range.to, est);
  const b = measure(db, range.prevFrom, range.prevTo, est);
  const k = (key: keyof typeof a, label: string, upIsGood = true, money = false): Kpi => ({ key, label, value: a[key], prev: b[key], money, upIsGood, pct: b[key] ? Math.round(((a[key] - b[key]) / b[key]) * 1000) / 10 : null });
  return {
    range,
    kpis: [
      k("receipts", "Encaissé", true, true),
      k("invoiced", "Facturé", true, true),
      k("consultations", "Consultations"),
      k("newClients", "Nouveaux clients"),
      k("counterSales", "Ventes au comptoir"),
      k("basket", "Panier moyen au comptoir", true, true),
      k("vaccinations", "Vaccinations"),
      k("hospitalisations", "Hospitalisations"),
      k("unpaid", "Reste à encaisser sur la période", false, true),
      k("losses", "Pertes de stock", false),
    ],
  };
}

/** Points marquants : les plus fortes hausses et baisses (au-delà de 10 %), et ce qui demande une action. */
export function highlights(kpis: Kpi[], prevLabel: string, vs = `à ${prevLabel}`): { tone: "good" | "bad" | "info"; text: string }[] {
  const out: { tone: "good" | "bad" | "info"; text: string }[] = [];
  const moved = kpis.filter((x) => x.pct != null && Math.abs(x.pct) >= 10).sort((a, b) => Math.abs(b.pct!) - Math.abs(a.pct!));
  for (const x of moved.slice(0, 4)) {
    const up = x.pct! > 0;
    out.push({ tone: up === x.upIsGood ? "good" : "bad", text: `${x.label} : ${up ? "+" : ""}${String(x.pct).replace(".", ",")} % par rapport ${vs}.` });
  }
  for (const x of kpis.filter((y) => y.pct == null && y.value > 0 && y.prev === 0)) out.push({ tone: x.upIsGood ? "good" : "bad", text: `${x.label} : ${x.money ? "" : x.value} nouveau sur la période (rien ${prevLabel}).`.replace(" :  nouveau", " : en hausse") });
  return out.slice(0, 6);
}
