import {clFamilies,clFamilyText} from "./dailyOps";
import { docTotal, invoiceBalance, isActiveInvoice, isLowStock, lotUsable, productStock } from "./calc";
import { receiptsOn, stockOut, BUCKET_META } from "./daily";
import { addDays, formatDate, formatXOF } from "./format";
import type { DemoDB } from "./types";

/**
 * Rapport du jour, court et imprimable : chiffre d'affaires, produits sortis, consultations (motif et montant),
 * missions en résumé, stocks à commander d'urgence, crédits en cours.
 */
export function dailyReport(db: DemoDB, day: string, est?: string) {
  const site = (e?: string) => !est || !e || e === est;
  const receipts = receiptsOn(db, day, est);
  const invoiced = db.invoices.filter((i) => i.kind === "facture" && isActiveInvoice(i) && i.date.slice(0, 10) === day && site(i.establishmentId)).reduce((s, i) => s + docTotal(i.lines), 0);
  const out = stockOut(db, day, est);
  const consults = db.consultations
    .filter((c) => !c.legacy && c.date.slice(0, 10) === day && site(c.establishmentId))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c) => ({ code: c.code, patient: db.patients.find((p) => p.id === c.patientId)?.name ?? "—", reason: c.reason, amount: c.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0), status: c.status }));
  const missions = db.missions
    .filter((m) => m.date.slice(0, 10) === day)
    .map((m) => ({ code: m.code, objective: m.objective, summary: (m.report ?? "").split(/\n|\. /)[0]?.slice(0, 140) ?? "" }));
  const limit = addDays(day, 30);
  const urgentStock = db.products
    .filter((p) => p.status === "actif" && isLowStock(db, p.id, est, day))
    .map((p) => ({ name: p.name, qty: productStock(db, p.id, est, day), unit: p.stockUnit, threshold: p.alertThreshold }))
    .sort((a, b) => a.qty - b.qty);
  const expiring = db.lots
    .filter((l) => l.qtyAvailable > 0 && lotUsable(l, day) && l.expiryDate <= limit && site(l.establishmentId))
    .map((l) => ({ name: db.products.find((p) => p.id === l.productId)?.name ?? "—", lot: l.ref, qty: l.qtyAvailable, date: l.expiryDate }))
    .sort((a, b) => a.date.localeCompare(b.date));
  // Crédits regroupés par client : montant dû, nombre de factures, retard s'il y en a un.
  const byClient = new Map<string, { client: string; due: number; n: number; late: boolean }>();
  for (const i of db.invoices) {
    if (i.kind !== "facture" || !isActiveInvoice(i) || !site(i.establishmentId)) continue;
    const due = invoiceBalance(db, i);
    if (due <= 0.5) continue;
    const e = byClient.get(i.clientId) ?? { client: db.clients.find((c) => c.id === i.clientId)?.name ?? "—", due: 0, n: 0, late: false };
    e.due += due;
    e.n += 1;
    e.late ||= i.dueDate.slice(0, 10) < day;
    byClient.set(i.clientId, e);
  }
  const credits = [...byClient.values()].sort((a, b) => b.due - a.due);
  return { day, families:clFamilies(db,day,day,est), receipts, invoiced, out, consults, missions, urgentStock, expiring, credits, creditTotal: credits.reduce((s, x) => s + x.due, 0) };
}

export type DailyReport = ReturnType<typeof dailyReport>;

/** Texte court à coller dans WhatsApp ou à envoyer au DG dans l'application. */
export function dailyReportText(r: DailyReport, clinic: string): string {
  const L: string[] = [`*Rapport du ${formatDate(r.day)} — ${clinic}*`];
  L.push(`Encaissé : ${formatXOF(r.receipts.total)} (${r.receipts.count} encaissement(s)) · facturé : ${formatXOF(r.invoiced)}`);
  const b = Object.entries(r.receipts.buckets).filter(([, v]) => v > 0).map(([k, v]) => `${BUCKET_META[k as keyof typeof BUCKET_META]?.label ?? k} ${formatXOF(v)}`);
  if (b.length) L.push(`Par activité : ${b.join(" · ")}`);
  L.push(`Consultations : ${r.consults.length}${r.consults.length ? ` (${formatXOF(r.consults.reduce((s, c) => s + c.amount, 0))})` : ""}`);
  for (const c of r.consults.slice(0, 12)) L.push(`- ${c.patient} : ${c.reason} — ${formatXOF(c.amount)}`);
  if(r.families.length)L.push("Produits sortis par famille · valeur indicative au tarif de vente",clFamilyText(r.families));
  if (r.missions.length) L.push(`Missions : ${r.missions.map((m) => `${m.code} ${m.objective}`).join(" ; ")}`);
  if (r.urgentStock.length) L.push(`⚠ Stock à commander : ${r.urgentStock.slice(0, 8).map((s) => `${s.name} (${s.qty})`).join(", ")}`);
  if (r.expiring.length) L.push(`Péremption sous 30 j : ${r.expiring.slice(0, 5).map((s) => `${s.name} ${formatDate(s.date)}`).join(", ")}`);
  L.push(`Crédits clients en cours : ${formatXOF(r.creditTotal)} (${r.credits.length} client(s), dont ${r.credits.filter((c) => c.late).length} en retard)`);
  return L.join("\n");
}
