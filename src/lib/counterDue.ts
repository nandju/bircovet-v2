import { invoiceBalance, invoiceTotal, taxAmounts } from "./calc";
import { rxUnitPrice } from "./services/prescriptionsService";
import type { Consultation, DemoDB, Invoice, Prescription } from "./types";

/** v128 : ce qu'un client doit encore régler au comptoir après une ou plusieurs consultations. */
export interface CounterDue {
  clientId: string;
  consultations: Consultation[];
  /** Actes pas encore sur une facture. */
  acts: number;
  /** Factures de ces consultations : brouillons (total) ou validées (reste dû). */
  invoices: { inv: Invoice; due: number }[];
  /** Médicaments de l'ordonnance à remettre et à vendre. */
  meds: { rx: Prescription; qty: number; price: number }[];
  /** Médicaments déjà sur la facture mais pas encore remis (à délivrer depuis l'ordonnance). */
  toHandOver: Prescription[];
  total: number;
}

const OPEN: Prescription["status"][] = ["brouillon", "a_valider", "validee", "partiellement_delivree"];
const rest = (r: Prescription) => r.quantity - r.deliveries.reduce((s, x) => s + x.qty, 0);
export const actsTotal = (c: Consultation) => Math.round(c.acts.reduce((s, a) => s + a.qty * a.unitPrice, 0));
/** Actes chiffrés qui ne sont sur aucune facture. */
export const unbilledActs = (c: Consultation) => (c.invoiceId || c.legacy || c.financialStatus === "regle_avance" ? 0 : actsTotal(c));

export function counterDueOf(db: DemoDB, list: Consultation[]): CounterDue {
  const ids = new Set(list.map((c) => c.id));
  const billed = new Set(list.map((c) => c.invoiceId).filter(Boolean));
  const invoices = db.invoices
    .filter((i) => i.kind === "facture" && i.status !== "annulee" && !i.removedAt && (billed.has(i.id) || (!!i.pairId && billed.has(i.pairId))))
    .map((inv) => ({ inv, due: inv.status === "brouillon" || inv.status === "a_valider" ? invoiceTotal(inv) : Math.max(0, invoiceBalance(db, inv)) }))
    .filter((x) => x.due > 0);
  const rx = db.prescriptions.filter((r) => !!r.consultationId && ids.has(r.consultationId) && !r.hospitalizationId && !r.external && OPEN.includes(r.status) && rest(r) > 0);
  const meds = rx.filter((r) => !r.billedInvoiceId && !r.counterSkippedAt && !r.skipClosedAt && db.products.some((p) => p.id === r.productId)).map((r) => ({ rx: r, qty: rest(r), price: rxUnitPrice(db, r) }));
  const acts = list.reduce((s, c) => s + unbilledActs(c), 0);
  return {
    clientId: list[0]?.clientId ?? "", consultations: list, acts, invoices, meds, toHandOver: rx.filter((r) => r.billedInvoiceId),
    total: acts + invoices.reduce((s, x) => s + x.due, 0) + Math.round(meds.reduce((s, m) => s + m.qty * m.price, 0)),
  };
}

/** v130 : détail exact à encaisser, taxes de la clinique comprises. `skip` : médicaments que le client ne prend pas. */
export function counterBill(db: DemoDB, x: CounterDue, skip: string[] = []) {
  const taxes = (db.settings.tax?.taxes ?? []).filter((t) => (db.settings.tax?.defaultIds ?? []).includes(t.id));
  const line = (id: string, label: string, qty: number, unitPrice: number) => ({ id, label, kind: "service" as const, qty, unitPrice, discountPct: 0 });
  const many = x.consultations.length > 1;
  const pet = (c: Consultation) => (many ? ` · ${db.patients.find((p) => p.id === c.patientId)?.name ?? ""}` : "");
  const acts = x.consultations.filter((c) => unbilledActs(c) > 0).flatMap((c) => c.acts.filter((a) => a.qty * a.unitPrice > 0).map((a) => line(`${c.id}-${a.id}`, `${a.label}${a.qty !== 1 ? ` × ${a.qty}` : ""}${pet(c)}`, a.qty, a.unitPrice)));
  const meds = x.meds.filter((m) => !skip.includes(m.rx.id)).map((m) => line(m.rx.id, "", m.qty, m.price));
  const part = (lines: typeof acts) => (lines.length ? { total: invoiceTotal({ lines, taxes }), tax: taxAmounts({ lines, taxes }).reduce((s, t) => s + t.amount, 0) } : { total: 0, tax: 0 });
  const a = part(acts), m = part(meds);
  const owed = x.invoices.map(({ inv, due }) => ({ id: inv.id, label: `Facture ${inv.code}`, amount: due }));
  return {
    lines: [...acts.map((l) => ({ id: l.id, label: l.label, amount: l.qty * l.unitPrice })), ...owed],
    tax: a.tax + m.tax,
    total: a.total + m.total + owed.reduce((s, o) => s + o.amount, 0),
  };
}

const byClient = (db: DemoDB, list: Consultation[]) => {
  const m = new Map<string, Consultation[]>();
  for (const c of list) m.set(c.clientId, [...(m.get(c.clientId) ?? []), c]);
  return [...m.values()].map((l) => counterDueOf(db, l)).filter((x) => x.total > 0);
};

/** Consultations envoyées au comptoir et pas encore réglées, un client par ligne, la plus ancienne d'abord. */
export function counterQueue(db: DemoDB, establishmentId?: string): CounterDue[] {
  const at = (x: CounterDue) => x.consultations.map((c) => c.counter!.sentAt).sort()[0]!;
  return byClient(db, db.consultations.filter((c) => c.counter && !c.counter.closedAt && !c.legacy && (!establishmentId || c.establishmentId === establishmentId))).sort((a, b) => at(a).localeCompare(at(b)));
}

/** Consultations récentes avec des actes non facturés que personne n'a envoyées au comptoir. */
export function forgottenVisits(db: DemoDB, today: string, establishmentId?: string, days = 7): CounterDue[] {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - days * 864e5).toISOString().slice(0, 10);
  return byClient(db, db.consultations.filter((c) => !c.counter && unbilledActs(c) > 0 && c.date.slice(0, 10) >= since && c.date.slice(0, 10) <= today && (!establishmentId || c.establishmentId === establishmentId)));
}
