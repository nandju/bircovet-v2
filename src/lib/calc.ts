/** Calculs métier purs (aucun effet de bord). */
import type { InvoiceTax, DemoDB, Invoice, Patient, InvoiceLine, InvoiceStatus, LotAllocation, StockLot } from "./types";

export const lineTotal = (l: Pick<InvoiceLine, "qty" | "unitPrice" | "discountPct">) =>
  Math.round(l.qty * l.unitPrice * (1 - (l.discountPct || 0) / 100));

export const docTotal = (lines: InvoiceLine[]) => lines.reduce((s, l) => s + lineTotal(l), 0);

/** Montant de chaque taxe d'une facture (arrondi au franc), calculé sur le total hors taxes. */
/** Droit fixe d'une taxe par tranches (timbre) pour un montant hors taxes. */
export const bracketAmount = (base: number, brackets: { upTo: number | null; amount: number }[]) => {
  if (base <= 0) return 0;
  const sorted = [...brackets].sort((a, b) => (a.upTo ?? Infinity) - (b.upTo ?? Infinity));
  return (sorted.find((b) => b.upTo == null || base <= b.upTo) ?? sorted[sorted.length - 1])?.amount ?? 0;
};
export const taxAmountFor = (base: number, t: Pick<InvoiceTax, "ratePct" | "brackets">) => (t.brackets?.length ? bracketAmount(base, t.brackets) : Math.round((base * t.ratePct) / 100));
/** Libellé d'une taxe : « TVA (18 %) » ou « Timbre fiscal (par tranche) ». */
export const taxLabel = (t: Pick<InvoiceTax, "label" | "ratePct" | "brackets">) => `${t.label} (${t.brackets?.length ? "par tranche" : `${t.ratePct.toLocaleString("fr-FR")} %`})`;
export const taxAmounts = (inv: Pick<Invoice, "lines" | "taxes">) => (inv.taxes ?? []).map((t) => ({ ...t, amount: taxAmountFor(docTotal(inv.lines), t) }));

/** Total à payer d'une facture : hors taxes + taxes. Le chiffre d'affaires reste calculé hors taxes (docTotal). */
export const invoiceTotal = (inv: Pick<Invoice, "lines" | "taxes">) => docTotal(inv.lines) + taxAmounts(inv).reduce((s, t) => s + t.amount, 0);

export const docGross = (lines: InvoiceLine[]) => lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);

export const maxDiscount = (lines: InvoiceLine[]) => lines.reduce((m, l) => Math.max(m, l.discountPct || 0), 0);

const ACTIVE_STATUSES: InvoiceStatus[] = ["validee", "partiellement_payee", "payee", "en_retard"];
export const isActiveInvoice = (inv: Invoice) => ACTIVE_STATUSES.includes(inv.status);

/**
 * Index des règlements et des avoirs par facture, pour ne pas parcourir tous les règlements à chaque facture
 * (sinon une liste de 6 000 factures × 6 000 règlements bloque l'écran). L'index est lié au tableau lu ;
 * il n'est jamais utilisé pendant une opération (le brouillon change) : voir mutationStart/mutationEnd.
 */
let mutating = 0;
let paidIdx: { arr: unknown; len: number; map: Map<string, number> } | null = null;
let creditIdx: { arr: unknown; len: number; map: Map<string, Invoice[]> } | null = null;
export function mutationStart() {
  mutating++;
  paidIdx = creditIdx = null;
}
export function mutationEnd() {
  mutating = Math.max(0, mutating - 1);
  paidIdx = creditIdx = null;
}

export function invoicePaid(db: DemoDB, invoiceId: string): number {
  if (mutating) {
    let s = 0;
    for (const p of db.payments) for (const a of p.allocations) if (a.invoiceId === invoiceId) s += a.amount;
    return s;
  }
  if (!paidIdx || paidIdx.arr !== db.payments || paidIdx.len !== db.payments.length) {
    const map = new Map<string, number>();
    for (const p of db.payments) for (const a of p.allocations) if (a.invoiceId) map.set(a.invoiceId, (map.get(a.invoiceId) ?? 0) + a.amount);
    paidIdx = { arr: db.payments, len: db.payments.length, map };
  }
  return paidIdx.map.get(invoiceId) ?? 0;
}

function creditNotesOf(db: DemoDB, invoiceId: string): Invoice[] {
  if (mutating) return db.invoices.filter((i) => i.kind === "avoir" && i.originalInvoiceId === invoiceId);
  if (!creditIdx || creditIdx.arr !== db.invoices || creditIdx.len !== db.invoices.length) {
    const map = new Map<string, Invoice[]>();
    for (const i of db.invoices) if (i.kind === "avoir" && i.originalInvoiceId) map.set(i.originalInvoiceId, [...(map.get(i.originalInvoiceId) ?? []), i]);
    creditIdx = { arr: db.invoices, len: db.invoices.length, map };
  }
  return creditIdx.map.get(invoiceId) ?? [];
}

export function invoiceCredited(db: DemoDB, invoiceId: string): number {
  return creditNotesOf(db, invoiceId).filter(isActiveInvoice).reduce((s, i) => s + invoiceTotal(i), 0);
}

/** Avoirs d'une facture, hors taxes (pour le chiffre d'affaires). */
export function invoiceCreditedHT(db: DemoDB, invoiceId: string): number {
  return creditNotesOf(db, invoiceId).filter(isActiveInvoice).reduce((s, i) => s + docTotal(i.lines), 0);
}

export function invoiceBalance(db: DemoDB, inv: Invoice): number {
  if (inv.kind === "avoir") return 0;
  return invoiceTotal(inv) - invoicePaid(db, inv.id) - invoiceCredited(db, inv.id);
}

/** Recalcule le statut de paiement d'une facture validée. */
export function deriveInvoiceStatus(db: DemoDB, inv: Invoice, today: string): InvoiceStatus {
  if (!isActiveInvoice(inv)) return inv.status;
  if (inv.kind === "avoir") return "validee";
  const balance = invoiceBalance(db, inv);
  const paid = invoicePaid(db, inv.id);
  if (balance <= 0) return "payee";
  if (inv.dueDate < today) return "en_retard";
  if (paid > 0) return "partiellement_payee";
  return "validee";
}

export function receivablePaid(db: DemoDB, receivableId: string): number {
  let s = 0;
  for (const p of db.payments) for (const a of p.allocations) if (a.receivableId === receivableId) s += a.amount;
  return s;
}

export function paymentUnallocated(p: { amount: number; allocations: { amount: number }[] }): number {
  return p.amount - p.allocations.reduce((s, a) => s + a.amount, 0);
}

export function clientOutstanding(db: DemoDB, clientId: string): number {
  const inv = db.invoices
    .filter((i) => i.clientId === clientId && i.kind === "facture" && isActiveInvoice(i))
    .reduce((s, i) => s + Math.max(0, invoiceBalance(db, i)), 0);
  const old = db.openingReceivables
    .filter((r) => r.clientId === clientId)
    .reduce((s, r) => s + Math.max(0, r.amount - receivablePaid(db, r.id)), 0);
  return inv + old;
}

export function clientCreditBalance(db: DemoDB, clientId: string): number {
  return db.payments.filter((p) => p.clientId === clientId).reduce((s, p) => s + paymentUnallocated(p), 0);
}

/* ---------------- Comptes ---------------- */

/** Solde d'un compte (à une date incluse si « until » est donné, AAAA-MM-JJ). */
export function accountBalance(db: DemoDB, accountId: string, until?: string): number {
  const ok = (d?: string) => !until || (d ?? "").slice(0, 10) <= until;
  const acc = db.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  if (until && acc.openingDate && acc.openingDate.slice(0, 10) > until) return 0;
  let s = acc.openingBalance;
  for (const p of db.payments) if (p.accountId === accountId && ok(p.date)) s += p.amount;
  for (const e of db.expenses) if (e.accountId === accountId && e.status === "approuvee" && ok(e.date)) s -= e.amount;
  for (const b of db.bills ?? []) for (const p of b.payments) if (p.accountId === accountId && ok(p.date)) s -= p.amount;
  // Écarts de caisse constatés à la clôture et justifiés : la caisse repart du montant compté.
  for (const c of db.closings) if (c.accountId === accountId && c.adjusted && ok(c.date)) s += c.counted - c.expected;
  for (const t of db.accountTransfers) {
    if (!ok(t.date)) continue;
    if (t.fromAccountId === accountId) s -= t.amount + t.fees;
    if (t.toAccountId === accountId) s += t.amount;
  }
  // Apports et prêts : de l'argent qui entre (et ses remboursements qui sortent), sans être une recette.
  for (const f of db.fundings ?? []) {
    if (f.status === "annule") continue;
    if (!f.historical && f.accountId === accountId && ok(f.date)) s += f.amount;
    for (const r of f.repayments) if (!r.historical && r.accountId === accountId && ok(r.date)) s -= r.amount;
  }
  return s;
}

/* ---------------- Stock ---------------- */

export function lotUsable(lot: StockLot, today: string): boolean {
  return lot.status === "disponible" && lot.expiryDate >= today && lot.qtyAvailable > 0;
}

export function lotBlockReason(lot: StockLot, today: string): string | null {
  if (lot.status === "quarantaine") return "Lot en quarantaine : délivrance bloquée.";
  if (lot.status === "perime" || lot.expiryDate < today) return "Lot périmé : délivrance bloquée.";
  if (lot.status === "reserve") return "Lot réservé.";
  if (lot.qtyAvailable <= 0) return "Lot épuisé.";
  return null;
}

export function productStock(db: DemoDB, productId: string, establishmentId?: string, today?: string): number {
  return db.lots
    .filter(
      (l) =>
        l.productId === productId &&
        (!establishmentId || l.establishmentId === establishmentId) &&
        (today ? lotUsable(l, today) : l.status !== "perime"),
    )
    .reduce((s, l) => s + l.qtyAvailable, 0);
}

/** Sélection FEFO : lots utilisables, péremption la plus proche en premier. */
export function pickLotsFEFO(
  db: DemoDB,
  productId: string,
  establishmentId: string,
  qty: number,
  today: string,
): { ok: true; allocations: LotAllocation[] } | { ok: false; error: string } {
  const lots = db.lots
    .filter((l) => l.productId === productId && l.establishmentId === establishmentId && lotUsable(l, today))
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const available = lots.reduce((s, l) => s + l.qtyAvailable, 0);
  if (available < qty)
    return {
      ok: false,
      error: `Stock utilisable insuffisant (${available} disponible(s), ${qty} demandé(s)). Les lots périmés ou en quarantaine sont exclus.`,
    };
  const allocations: LotAllocation[] = [];
  let rest = qty;
  for (const l of lots) {
    if (rest <= 0) break;
    const take = Math.min(rest, l.qtyAvailable);
    allocations.push({ lotId: l.id, qty: take });
    rest -= take;
  }
  return { ok: true, allocations };
}

export function isLowStock(db: DemoDB, productId: string, establishmentId: string | undefined, today: string): boolean {
  const p = db.products.find((x) => x.id === productId);
  if (!p || p.status !== "actif") return false;
  return productStock(db, productId, establishmentId, today) <= p.alertThreshold;
}

/* ---------------- Lookups ---------------- */

export const byId = <T extends { id: string }>(list: T[], id: string | undefined): T | undefined =>
  id ? list.find((x) => x.id === id) : undefined;

export const userName = (db: DemoDB, id?: string) => byId(db.users, id)?.name ?? "—";
export const clientName = (db: DemoDB, id?: string) => byId(db.clients, id)?.name ?? "—";
/** Pour qui est le rendez-vous : le client, ou la personne sans fiche (prospect). */
export const apptWho = (db: DemoDB, a: { clientId: string; visitor?: { name: string } }) => (a.clientId ? clientName(db, a.clientId) : a.visitor ? `${a.visitor.name} (sans fiche)` : "—");
/** Lien pour démarrer la consultation d'un rendez-vous : d'abord la fiche client si la personne n'en a pas. */
export const apptConsultHref = (a: { id: string; clientId: string; consultationId?: string }) => (a.consultationId ? `/consultations/${a.consultationId}` : a.clientId ? `/consultations/nouvelle?rdv=${a.id}` : `/clients/nouveau?rdv=${a.id}`);
/** Miniature d'un animal : sa photo de profil, sinon la dernière photo du dossier. */
export const patientThumb = (p?: Pick<Patient, "avatar" | "photos"> | null) => p?.avatar ?? p?.photos?.[0]?.dataUrl;

export const patientName = (db: DemoDB, id?: string) => byId(db.patients, id)?.name ?? "—";
export const productName = (db: DemoDB, id?: string) => byId(db.products, id)?.name ?? "—";
export const establishmentName = (db: DemoDB, id?: string) => byId(db.establishments, id)?.name ?? "—";
export const supplierName = (db: DemoDB, id?: string) => byId(db.suppliers, id)?.name ?? "—";
export const accountName = (db: DemoDB, id?: string) => byId(db.accounts, id)?.name ?? "—";
export const lotRef = (db: DemoDB, id?: string) => byId(db.lots, id)?.ref ?? "—";
