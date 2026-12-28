import { counterDueOf } from "../counterDue";
import { invoiceBalance } from "../calc";
import { formatXOF } from "../format";
import { can } from "../permissions";
import type { ActionCtx, DemoDB, MobileOperator, PaymentMethod } from "../types";
import { audit, fail, must, notify, produce, requireOnline, type Service } from "./core";
import { counterSale } from "./counterSaleService";
import { groupedInvoice, validateDraft } from "./invoicesService";
import { recordPayment } from "./paymentsService";

const pick = (d: DemoDB, ids: string[]) => {
  if (!ids.length) fail("Aucune consultation choisie.");
  const list = [...new Set(ids)].map((id) => must(d.consultations.find((x) => x.id === id), "Consultation introuvable."));
  if (list.some((c) => c.clientId !== list[0]!.clientId)) fail("Ces consultations ne sont pas du même client.");
  return list;
};
const names = (d: DemoDB, list: { patientId: string }[]) => list.map((c) => d.patients.find((p) => p.id === c.patientId)?.name ?? "").filter(Boolean).join(", ");
const ntfId = (id: string) => `comptoir:${id}`;

/** v128 : consultation finie, le comptoir la reçoit dans « À régler » et il est prévenu. */
export const sendToCounter: Service<{ consultationIds: string[]; note?: string }> = (db, ctx, { consultationIds, note }) =>
  produce(db, (d) => {
    const list = pick(d, consultationIds);
    if (list.some((c) => c.legacy)) fail("Cette consultation a été facturée avant Cliva.");
    const due = counterDueOf(d, list);
    if (due.total <= 0) fail("Rien à régler : ajoutez les actes avec leur prix, ou l'ordonnance.");
    for (const c of list) c.counter = { sentAt: ctx.now, byId: ctx.user.id, note: note?.trim() || undefined };
    const client = d.clients.find((c) => c.id === due.clientId);
    const id = ntfId(list[0]!.id);
    d.notifications = d.notifications.filter((n) => n.id !== id);
    notify(d, ctx, { title: `À régler : ${client?.name ?? ""}`, body: `${names(d, list)} · ${formatXOF(due.total)}. Envoyé par ${ctx.user.name}.${note?.trim() ? ` ${note.trim()}` : ""}`, level: "info", link: "/stock/vente?regler=1", toRoles: ["accueil", "assistant"], push: true });
    d.notifications[0]!.id = id;
    audit(d, ctx, { module: "Consultations", action: "Envoi au comptoir", target: list.map((c) => c.code).join(", "), newValue: String(due.total) });
    return { message: `Envoyé au comptoir : ${formatXOF(due.total)} à régler.` };
  });

/** Reprendre une consultation envoyée trop tôt. */
export const recallFromCounter: Service<{ consultationIds: string[] }> = (db, ctx, { consultationIds }) =>
  produce(db, (d) => {
    const list = pick(d, consultationIds);
    for (const c of list) { c.counter = undefined; d.notifications = d.notifications.filter((n) => n.id !== ntfId(c.id)); }
    audit(d, ctx, { module: "Consultations", action: "Retrait du comptoir", target: list.map((c) => c.code).join(", ") });
    return { message: "Retirée de la liste du comptoir." };
  });

/** Facture les actes restants et valide les brouillons : le comptoir n'a plus qu'à encaisser. */
function prepare(d: DemoDB, ctx: ActionCtx, ids: string[]) {
  requireOnline(ctx, "Encaissement d'une consultation");
  if (!can(ctx.user.roleId, "encaissement", "create")) fail("Encaissement non autorisé.");
  const list = pick(d, ids);
  const toBill = list.filter((c) => !c.invoiceId && !c.legacy && c.financialStatus !== "regle_avance" && c.acts.some((a) => a.qty * a.unitPrice > 0));
  // Les médicaments ne sont pas mis sur cette facture : ils passent par la vente, qui sort le stock.
  if (toBill.length) groupedInvoice(d, ctx, { clientId: list[0]!.clientId, consultationIds: toBill.map((c) => c.id), split: false, actsOnly: true });
  for (const { inv } of counterDueOf(d, list).invoices) if (inv.status === "brouillon" || inv.status === "a_valider") validateDraft(d, ctx, must(d.invoices.find((x) => x.id === inv.id)));
  return counterDueOf(d, list);
}

/** Prépare l'encaissement. Renvoie les factures à régler. */
export const counterCheckout: Service<{ consultationIds: string[] }, { invoiceIds: string[] }> = (db, ctx, { consultationIds }) =>
  produce(db, (d) => {
    const due = prepare(d, ctx, consultationIds);
    return { message: "Prêt à encaisser.", data: { invoiceIds: due.invoices.map((x) => x.inv.id) } };
  });

/** Le client paiera plus tard : la facture reste due (créances), la ligne quitte le comptoir. */
export const counterCredit: Service<{ consultationIds: string[] }> = (db, ctx, { consultationIds }) =>
  produce(db, (d) => {
    const due = prepare(d, ctx, consultationIds);
    if (due.meds.length) fail("Servez d'abord les médicaments : au panier, écrivez 0 dans « Reçu » pour vendre à crédit.");
    if (d.clients.find((c) => c.id === due.clientId)?.isWalkIn) fail("Un client de passage règle la totalité.");
    for (const c of due.consultations) c.counter = { ...(c.counter ?? { sentAt: ctx.now, byId: ctx.user.id }), closedAt: ctx.now, closedById: ctx.user.id };
    audit(d, ctx, { module: "Facturation", action: "Consultation laissée à crédit", target: due.consultations.map((c) => c.code).join(", "), newValue: String(due.total) });
    return { message: `${formatXOF(due.total)} à crédit : à suivre dans les créances du client.` };
  });

export interface CounterPayInput {
  consultationIds: string[];
  /** Sommes reçues, un ou deux moyens. Moins que le total : le reste est à crédit. */
  parts: { method: PaymentMethod; operator?: MobileOperator; accountId: string; amount: number }[];
  /** Médicaments que le client ne prend pas (rappel). */
  skippedRxIds?: string[];
  opKey: string;
}

/** v130 : actes et médicaments payés en une fois. Tout passe ou rien ne change (stock compris). */
export const counterPay: Service<CounterPayInput, { invoiceIds: string[] }> = (db, ctx, input) => {
  const before = db.consultations.filter((c) => input.consultationIds.includes(c.id));
  const invIds = [...new Set(before.map((c) => c.invoiceId).filter((x): x is string => !!x))];
  if (before.some((c) => c.counter?.payKey === input.opKey)) return { ok: true, db, message: "Paiement déjà enregistré.", data: { invoiceIds: invIds } };
  // Déjà réglées au comptoir (encaissées ou laissées à crédit, autre clé) : mêmes factures, rien réécrit.
  if (before.length && before.every((c) => c.counter?.closedAt)) return { ok: true, db, message: "Déjà réglé au comptoir.", data: { invoiceIds: invIds } };
  // Plus rien à encaisser ni à remettre (facture classique déjà soldée, ordonnance servie) : rien réécrit.
  if (before.length && counterDueOf(db, before).total <= 0) return { ok: true, db, message: "Rien à régler.", data: { invoiceIds: invIds } };
  const first = counterCheckout(db, ctx, { consultationIds: input.consultationIds });
  if (!first.ok) return first;
  let cur = first.db;
  const list = cur.consultations.filter((c) => input.consultationIds.includes(c.id));
  const due = counterDueOf(cur, list), skip = new Set(input.skippedRxIds ?? []);
  const take = due.meds.filter((m) => !skip.has(m.rx.id)), left = due.meds.filter((m) => skip.has(m.rx.id));
  const parts = input.parts.filter((p) => p.amount > 0), ids = due.invoices.map((x) => x.inv.id);
  const paid = parts.reduce((s, p) => s + p.amount, 0);
  if (cur.clients.find((c) => c.id === due.clientId)?.isWalkIn && !take.length && paid < due.invoices.reduce((s, x) => s + x.due, 0)) return { ok: false, error: "Un client de passage règle la totalité." };
  const out = [...ids];
  if (take.length) {
    const cash = cur.accounts.find((a) => a.type === "caisse")?.id ?? "";
    const r = counterSale(cur, ctx, {
      clientId: due.clientId, lines: take.map((m) => ({ productId: m.rx.productId, qty: m.qty, unitPrice: m.price, discountPct: 0, rxId: m.rx.id })), rxSkipped: left.map((m) => m.rx.id), settleInvoiceIds: ids,
      payment: parts[0] ?? { method: "especes", accountId: cash, amount: 0 }, extraPayments: parts.slice(1), taxIds: cur.settings.tax?.defaultIds ?? [], opKey: input.opKey,
    });
    if (!r.ok) return r;
    cur = r.db;
    if (r.data) out.unshift(r.data.invoiceId);
  } else {
    const owed = due.invoices.map((x) => ({ id: x.inv.id, rest: x.due }));
    for (const [k, p] of parts.entries()) {
      let amount = p.amount;
      for (const o of owed) {
        const a = Math.min(amount, o.rest);
        if (a <= 0) continue;
        const r = recordPayment(cur, ctx, { clientId: due.clientId, amount: a, method: p.method, operator: p.operator, accountId: p.accountId, kind: "reglement", allocations: [{ invoiceId: o.id, amount: a }], reference: "", note: "", opKey: `${input.opKey}-${k}-${o.id}` });
        if (!r.ok) return r;
        cur = r.db; o.rest -= a; amount -= a;
      }
    }
  }
  return produce(cur, (d) => {
    if (!take.length) for (const m of left) { const rx = d.prescriptions.find((x) => x.id === m.rx.id); if (rx) Object.assign(rx, { counterSkippedAt: ctx.now, counterSkippedById: ctx.user.id }); }
    for (const c of d.consultations) if (input.consultationIds.includes(c.id)) c.counter = { ...(c.counter ?? { sentAt: ctx.now, byId: ctx.user.id }), closedAt: ctx.now, closedById: ctx.user.id, payKey: input.opKey };
    const rest = out.reduce((s, id) => { const i = d.invoices.find((x) => x.id === id); return s + (i ? Math.max(0, invoiceBalance(d, i)) : 0); }, 0);
    audit(d, ctx, { module: "Facturation", action: "Encaissement au comptoir", target: list.map((c) => c.code).join(", "), newValue: `${paid} encaissés, ${rest} à crédit` });
    return { message: `${paid > 0 ? `${formatXOF(paid)} encaissés.` : "Rien encaissé."}${rest > 0 ? ` Reste dû : ${formatXOF(rest)}.` : ""}`, data: { invoiceIds: out } };
  });
};
