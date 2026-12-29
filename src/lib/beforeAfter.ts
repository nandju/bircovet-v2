import { clientName, docTotal, invoiceBalance, isActiveInvoice, patientName, receivablePaid } from "./calc";
import { legacyDate } from "./services/legacyService";
import { signedRevenue } from "./services/reportsService";
import type { DemoDB } from "./types";

/** v132 : tout ce qui a été fait avant Cliva (cahier, dossiers papier) et avec Cliva, sur une même liste. */
export type When = "avant" | "avec";
export interface WorkRow {
  id: string;
  when: When;
  kind: "consultation" | "facture" | "encaissement" | "depense" | "reste";
  date: string;
  title: string;
  sub: string;
  amount?: number;
  patientId?: string;
  href?: string;
}

export function workRows(db: DemoDB, confidential = false): WorkRow[] {
  const out: WorkRow[] = [];
  /** Reliquat d'origine d'une visite d'avant Cliva (0 : tout était encaissé). */
  const restOf = (id?: string) => (id ? db.openingReceivables.find((r) => r.id === id)?.amount ?? 0 : 0);
  const got = (id: string, date: string, title: string, sub: string, amount: number, href: string) => { if (amount > 0) out.push({ id: `e-${id}`, when: "avant", kind: "encaissement", date, title, sub, amount, href }); };
  for (const c of db.consultations) {
    const old = !!c.legacy;
    const base = { patientId: c.patientId, href: `/consultations/${c.id}`, title: patientName(db, c.patientId), sub: `${c.reason} · ${clientName(db, c.clientId)}` };
    out.push({ ...base, id: c.id, when: old ? "avant" : "avec", kind: "consultation", date: (old ? legacyDate(c) : c.date).slice(0, 10) });
    // Montant noté sur une visite reprise, sans facture : estimation.
    if (c.legacy && !c.legacy.invoiceId && c.legacy.amount) got(c.id, legacyDate(c), base.title, base.sub, c.legacy.amount - restOf(c.legacy.receivableId), base.href);
    if (c.legacy && !c.legacy.invoiceId && c.legacy.amount) out.push({ ...base, id: `m-${c.id}`, when: "avant", kind: "facture", date: legacyDate(c), amount: c.legacy.amount });
  }
  for (const i of db.invoices) {
    const old = i.status === "ancien";
    const amount = old ? Math.round(docTotal(i.lines)) : signedRevenue(i);
    if (!old && !amount) continue;
    out.push({ id: i.id, when: old ? "avant" : "avec", kind: "facture", date: i.date.slice(0, 10), title: i.code, sub: clientName(db, i.clientId), amount, href: `/facturation/factures/${i.id}` });
    if (old) got(i.id, i.date.slice(0, 10), i.code, clientName(db, i.clientId), amount - db.consultations.filter((c) => c.legacy?.invoiceId === i.id).reduce((s, c) => s + restOf(c.legacy?.receivableId), 0), `/facturation/factures/${i.id}`);
    const due = !old && i.kind === "facture" && isActiveInvoice(i) ? invoiceBalance(db, i) : 0;
    if (due > 0) out.push({ id: i.id, when: "avec", kind: "reste", date: i.date.slice(0, 10), title: i.code, sub: clientName(db, i.clientId), amount: due, href: `/facturation/factures/${i.id}` });
  }
  for (const r of db.openingReceivables) {
    const due = r.amount - receivablePaid(db, r.id);
    if (due > 0) out.push({ id: r.id, when: "avant", kind: "reste", date: r.originDate.slice(0, 10), title: clientName(db, r.clientId), sub: r.label, amount: due, href: `/clients/${r.clientId}` });
  }
  for (const p of db.payments) out.push({ id: p.id, when: "avec", kind: "encaissement", date: p.date.slice(0, 10), title: clientName(db, p.clientId), sub: "Paiement reçu", amount: p.amount });
  for (const e of db.expenses) {
    if ((e.status !== "ancien" && e.status !== "approuvee") || (e.confidential && !confidential)) continue;
    out.push({ id: e.id, when: e.status === "ancien" ? "avant" : "avec", kind: "depense", date: e.date.slice(0, 10), title: e.label, sub: e.code, amount: e.amount });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export function workTotals(rows: WorkRow[]) {
  const sum = (k: WorkRow["kind"]) => rows.filter((r) => r.kind === k).reduce((s, r) => s + (r.amount ?? 0), 0);
  const visits = rows.filter((r) => r.kind === "consultation");
  return { consultations: visits.length, animals: new Set(visits.map((r) => r.patientId)).size, billed: sum("facture"), collected: sum("encaissement"), expenses: sum("depense"), owed: sum("reste") };
}
