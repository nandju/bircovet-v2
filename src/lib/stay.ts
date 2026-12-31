/**
 * v137 : compte d'un séjour. Le client paie chaque jour : en entier, en partie ou d'avance.
 * Chaque encaissement met sur une facture les journées et les soins pas encore facturés. Le reste dû et les avances
 * se calculent toujours à partir des factures et des encaissements, jamais d'un total recopié.
 */
import { waitRows } from "./waiting";
import { invoiceBalance, invoiceCredited, invoicePaid, invoiceTotal, paymentUnallocated } from "./calc";
import { unbilledActs } from "./counterDue";
import { addDays, daysBetween, formatDate, formatXOF } from "./format";
import type { CareAct, Consultation, DemoDB, Hospitalization, ID, Invoice, InvoiceLine } from "./types";

/** Soin prévu pour une journée du séjour, avec son prix. « Fait » le transforme en soin effectué (stock sorti). */
export interface StayItem {
  id: ID;
  /** Journée, AAAA-MM-JJ. */
  date: string;
  kind: "acte" | "produit" | "libre";
  /** Tarif ou produit. */
  refId?: ID;
  label: string;
  qty: number;
  unitPrice: number;
  /** Dose tirée du flacon entamé (« 0,6 ml ») : le prix est celui de l'injection. */
  use?: { qty: number; unit: string };
  /** Posologie : « 0,6 mL, SC, 1 fois par jour ». */
  dose?: string;
  /** Ligne d'ordonnance donnée pendant le séjour. */
  rxId?: ID;
  doneAt?: string;
  doneById?: ID;
  careActId?: ID;
}

const day = (x: string) => x.slice(0, 10);
export const stayDays = (h: Hospitalization, now: string) => Math.max(1, daysBetween(day(h.admittedAt), day(h.dischargedAt ?? now)) + 1);

const live = (db: DemoDB, i: Invoice) => i.kind === "facture" && i.status !== "annulee" && !i.removedAt && !(invoiceTotal(i) > 0 && invoiceCredited(db, i.id) >= invoiceTotal(i));
const ofStay = (i: Invoice, h: Hospitalization) => i.lines.some((l) => l.source?.kind === "hospitalisation" && l.source.id === h.id);
/** Factures du séjour, la plus ancienne d'abord (sans les annulées ni celles entièrement reprises par un avoir). */
export const stayInvoices = (db: DemoDB, h: Hospitalization): Invoice[] =>
  db.invoices.filter((i) => (i.id === h.invoiceId || ofStay(i, h)) && live(db, i)).sort((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code));

const billed = (c: CareAct, list: Invoice[]) => c.billingLine?.status === "facturee" && (!c.billingLine.invoiceId || list.some((i) => i.id === c.billingLine!.invoiceId));

/** Journées et soins faits, pas encore facturés. Une facture du séjour règle toutes les journées jusqu'à sa date. */
export function provisionalLines(db: DemoDB, h: Hospitalization, now: string): InvoiceLine[] {
  if (h.status === "cloture") return [];
  const src = { kind: "hospitalisation" as const, id: h.id, label: h.code };
  const list = stayInvoices(db, h), start = day(h.admittedAt), last = list.at(-1)?.date.slice(0, 10);
  const from = last && last >= start ? addDays(last, 1) : start, to = addDays(start, stayDays(h, now) - 1);
  const days = from > to ? 0 : daysBetween(from, to) + 1;
  // Facture reliée à la main, sans ligne de ce séjour : elle couvre les soins faits jusqu'à sa date.
  const linked = list.filter((i) => !ofStay(i, h)).at(-1)?.date.slice(0, 10);
  const lines: InvoiceLine[] = [];
  if (days > 0 && h.dailyRate > 0) lines.push({ id: `hl-${h.id}-${from}`, label: days === 1 ? `Hospitalisation du ${formatDate(from)}` : `Hospitalisation du ${formatDate(from)} au ${formatDate(to)}`, kind: "service", qty: days, unitPrice: h.dailyRate, discountPct: 0, source: src });
  for (const c of [...h.careActs].reverse()) if (c.billingLine && !billed(c, list) && !(linked && day(c.date) <= linked)) lines.push({ id: `hl-${c.id}`, label: c.billingLine.label, kind: c.productId ? "produit" : "service", productId: c.productId, qty: c.billingLine.qty, unitPrice: c.billingLine.unitPrice, discountPct: 0, source: src });
  return lines;
}

export interface StayAccount {
  h: Hospitalization;
  days: number;
  /** Fait et pas encore facturé, taxes de la clinique comprises. */
  fresh: InvoiceLine[];
  freshTotal: number;
  /** Prévu aujourd'hui et pas encore fait. */
  planned: StayItem[];
  plannedTotal: number;
  invoices: { inv: Invoice; total: number; paid: number; due: number }[];
  /** Consultation d'origine : actes pas encore facturés. */
  consultation?: Consultation;
  consultationTotal: number;
  /** Reste des factures déjà faites (séjour et consultation d'origine). */
  owed: number;
  paid: number;
  /** Argent versé d'avance par ce client, pas encore utilisé. */
  advance: number;
  /** Taxes de ce qui est fait et prévu, pas encore facturé. */
  tax: number;
  /** À régler pour ce qui est fait, avance déduite. */
  due: number;
  /** À demander aujourd'hui : fait et prévu, avance déduite. */
  ask: number;
}

const draft = (i: Invoice) => i.status === "brouillon" || i.status === "a_valider";
export const clientAdvances = (db: DemoDB, clientId: string) => db.payments.filter((p) => p.clientId === clientId && !p.training && paymentUnallocated(p) > 0).sort((a, b) => a.date.localeCompare(b.date));

export function stayAccount(db: DemoDB, h: Hospitalization, now: string): StayAccount {
  const taxes = (db.settings.tax?.taxes ?? []).filter((t) => (db.settings.tax?.defaultIds ?? []).includes(t.id));
  const sum = (l: { id: string; label: string; qty: number; unitPrice: number }[]) => (l.length ? invoiceTotal({ lines: l.map((x) => ({ ...x, kind: "service" as const, discountPct: 0 })), taxes }) : 0);
  const consultation = h.consultationId ? db.consultations.find((c) => c.id === h.consultationId && c.clientId === h.clientId) : undefined;
  const own = stayInvoices(db, h);
  const first = consultation?.invoiceId ? db.invoices.find((i) => i.id === consultation.invoiceId && i.clientId === h.clientId && live(db, i) && !own.includes(i)) : undefined;
  const invoices = [...(first ? [first] : []), ...own].map((inv) => ({ inv, total: invoiceTotal(inv) - invoiceCredited(db, inv.id), paid: invoicePaid(db, inv.id), due: draft(inv) ? invoiceTotal(inv) : Math.max(0, invoiceBalance(db, inv)) }));
  const fresh = provisionalLines(db, h, now), freshTotal = sum(fresh);
  const planned = h.status === "en_cours" ? (h.dayItems ?? []).filter((x) => x.date === day(now) && !x.doneAt) : [];
  const plannedTotal = sum(planned);
  const consultationTotal = consultation && unbilledActs(consultation) > 0 ? sum(consultation.acts.filter((a) => a.qty * a.unitPrice > 0)) : 0;
  const owed = invoices.reduce((s, x) => s + x.due, 0);
  const advance = clientAdvances(db, h.clientId).reduce((s, p) => s + paymentUnallocated(p), 0);
  const ht = (l: { qty: number; unitPrice: number }[]) => l.reduce((s, x) => s + x.qty * x.unitPrice, 0);
  const tax = freshTotal + plannedTotal - Math.round(ht(fresh) + ht(planned));
  const done = freshTotal + consultationTotal + owed;
  return { h, days: stayDays(h, now), fresh, freshTotal, planned, plannedTotal, invoices, consultation, consultationTotal, owed, paid: invoices.reduce((s, x) => s + x.paid, 0), advance, tax, due: Math.max(0, done - advance), ask: Math.max(0, done + plannedTotal - advance) };
}

/** Séjours en cours ou sortis où il reste quelque chose à facturer ou à encaisser. */
export const staysDue = (db: DemoDB, now: string, establishmentId?: string): StayAccount[] =>
  db.hospitalizations
    .filter((h) => h.status !== "cloture" && (!establishmentId || h.establishmentId === establishmentId))
    .map((h) => stayAccount(db, h, now))
    .filter((a) => a.ask > 0 || a.fresh.length > 0 || a.consultationTotal > 0)
    .sort((a, b) => b.ask - a.ask);

/** Point du jour envoyé au propriétaire : ce qui est fait, ce qui est prévu, ce que ça coûte. */
export function stayDayText(db: DemoDB, a: StayAccount, today: string): string {
  const pet = db.patients.find((p) => p.id === a.h.patientId)?.name ?? "votre animal", owner = db.clients.find((c) => c.id === a.h.clientId)?.name ?? "";
  const row = (x: { label: string; qty: number; unitPrice: number }) => `- ${x.label}${x.qty > 1 && !x.label.startsWith("Hospitalisation du") ? ` × ${x.qty}` : ""} : ${formatXOF(x.qty * x.unitPrice)}`;
  const out = [`Bonjour ${owner},`, `Voici le point de ${pet}, jour ${a.days} d'hospitalisation (${formatDate(today)}).`];
  if (a.fresh.length) out.push("", "Fait :", ...a.fresh.map(row));
  if (a.planned.length) out.push("", "Prévu aujourd'hui :", ...a.planned.map(row));
  const now = a.freshTotal + a.plannedTotal;
  if (now) out.push("", `Total : ${formatXOF(now)}`);
  if (a.owed + a.consultationTotal) out.push(`Reste d'avant : ${formatXOF(a.owed + a.consultationTotal)}`);
  if (a.advance) out.push(`Avance déjà versée : ${formatXOF(a.advance)}`);
  out.push(a.ask ? `À régler : ${formatXOF(a.ask)}` : "Rien à régler aujourd'hui.");
  const waits = waitRows(db, a.h.careActs.map((c) => ({ productId: c.productId ?? c.clinic?.productId, givenOn: c.date })), db.patients.find((p) => p.id === a.h.patientId)?.species);
  if (waits.length) out.push("", "Délais d'attente :", ...waits.map((w) => `- ${w.name} : ${w.text}`));
  return out.join("\n");
}
