/** v137 : encaisser un séjour au jour le jour : tout, une partie, ou une avance pour les jours suivants. */
import { invoiceBalance, paymentUnallocated } from "../calc";
import { formatXOF, uid } from "../format";
import { can } from "../permissions";
import { clientAdvances, provisionalLines, stayAccount } from "../stay";
import type { MobileOperator, PaymentMethod } from "../types";
import { audit, fail, must, nextCode, produce, requireOnline, today, type Service } from "./core";
import { counterCheckout } from "./counterDueService";
import { buildInvoice, validateDraft } from "./invoicesService";

export interface StayPayInput {
  id: string;
  /** Sommes reçues. Rien : tout reste dû. Plus que le dû : le surplus est gardé en avance. */
  parts: { method: PaymentMethod; operator?: MobileOperator; accountId: string; amount: number }[];
  /** Date à laquelle le client a promis de payer le reste. */
  promisedOn?: string;
  opKey: string;
}

export const payStay: Service<StayPayInput, { invoiceId?: string; rest: number; advance: number }> = (db, ctx, input) => {
  const stay = db.hospitalizations.find((x) => x.id === input.id);
  if (!stay) return { ok: false, error: "Séjour introuvable." };
  const before = stayAccount(db, stay, ctx.now);
  if (stay.payKeys?.includes(input.opKey)) return { ok: true, db, message: "Paiement déjà enregistré.", data: { invoiceId: stay.invoiceId, rest: before.owed, advance: before.advance } };
  let cur = db;
  // Consultation d'origine pas encore facturée : ses actes passent sur leur propre facture.
  if (before.consultationTotal > 0) {
    const c = counterCheckout(cur, ctx, { consultationIds: [stay.consultationId!] });
    if (!c.ok) return c;
    cur = c.db;
  }
  return produce(cur, (d) => {
    requireOnline(ctx, "Encaissement d'un séjour");
    if (!can(ctx.user.roleId, "encaissement", "create")) fail("Encaissement non autorisé.");
    const h = must(d.hospitalizations.find((x) => x.id === input.id));
    if (h.establishmentId !== ctx.establishmentId) fail("Ce séjour est dans un autre site.");
    if (h.status === "cloture") fail("Séjour déjà clôturé.");
    const parts = input.parts.filter((p) => p.amount !== 0);
    if (parts.some((p) => !Number.isSafeInteger(p.amount) || p.amount < 0)) fail("Montant invalide.");
    if (input.promisedOn && (!/^\d{4}-\d{2}-\d{2}$/.test(input.promisedOn) || input.promisedOn < today(ctx))) fail("La date promise doit être aujourd'hui ou plus tard.");

    // 1. Ce qui est fait et pas encore facturé : une facture, validée tout de suite.
    const lines = provisionalLines(d, h, ctx.now);
    let invoiceId: string | undefined;
    if (lines.length) {
      const pet = d.patients.find((p) => p.id === h.patientId)?.name ?? "";
      invoiceId = buildInvoice(d, ctx, { clientId: h.clientId, lines, notes: `Séjour ${h.code}`, title: `Hospitalisation ${pet}`.trim(), dueDays: 0 });
      for (const c of h.careActs) if (c.billingLine && lines.some((l) => l.id === `hl-${c.id}`)) { c.billingLine.status = "facturee"; c.billingLine.invoiceId = invoiceId; }
      h.invoiceId = invoiceId;
    } else if (!parts.length && !before.owed && !before.consultationTotal) fail("Rien à facturer ni à encaisser aujourd'hui.");
    const open = stayAccount(d, h, ctx.now).invoices.map((x) => x.inv);
    for (const i of open) if (i.status === "brouillon" || i.status === "a_valider") validateDraft(d, ctx, i);

    // 2. L'avance déjà versée d'abord, puis l'argent reçu, sur la facture la plus ancienne.
    const rows = open.map((inv) => ({ inv, rest: Math.max(0, invoiceBalance(d, inv)) }));
    const spread = (amount: number) => {
      const out: { invoiceId: string; amount: number }[] = [];
      for (const r of rows) {
        const a = Math.min(amount, r.rest);
        if (a > 0) { out.push({ invoiceId: r.inv.id, amount: a }); r.rest -= a; amount -= a; }
      }
      return out;
    };
    for (const p of clientAdvances(d, h.clientId)) {
      const used = spread(paymentUnallocated(p));
      if (!used.length) break;
      p.allocations.push(...used);
      audit(d, ctx, { module: "Finances", action: "Avance utilisée", target: `${p.code} → ${h.code}`, newValue: String(used.reduce((s, x) => s + x.amount, 0)) });
    }
    parts.forEach((p, k) => {
      const acc = must(d.accounts.find((a) => a.id === p.accountId), "Compte d'encaissement requis.");
      if (p.method === "especes" && acc.type !== "caisse") fail("Un paiement en espèces doit être affecté à une caisse.");
      if (p.method === "mobile_money" && acc.type !== "mobile_money") fail("Un paiement Mobile Money doit être affecté à un compte Mobile Money.");
      const allocations = spread(p.amount);
      d.payments.unshift({ id: uid("pay"), code: nextCode(d, "payment", "DEMO-ENC"), date: today(ctx), clientId: h.clientId, amount: p.amount, method: p.method, operator: p.method === "mobile_money" ? p.operator : undefined, accountId: acc.id, kind: allocations.length ? "reglement" : "acompte", allocations, reference: "", userId: ctx.user.id, opKey: `${input.opKey}-${k}`, note: `Séjour ${h.code}` });
    });
    const rest = rows.reduce((s, r) => s + r.rest, 0);
    if (input.promisedOn) for (const r of rows) if (r.rest > 0) r.inv.dueDate = input.promisedOn;
    h.payKeys = [...(h.payKeys ?? []), input.opKey];
    const paid = parts.reduce((s, p) => s + p.amount, 0);
    const advance = clientAdvances(d, h.clientId).reduce((s, p) => s + paymentUnallocated(p), 0);
    const client = d.clients.find((c) => c.id === h.clientId);
    if (client) client.lastActivityAt = today(ctx);
    audit(d, ctx, { module: "Hospitalisation", action: "Encaissement du séjour", target: h.code, newValue: `${paid} encaissés, ${rest} à payer, ${advance} d'avance` });
    return { message: `${paid ? `${formatXOF(paid)} encaissés.` : "Soins facturés."}${rest ? ` Reste à payer : ${formatXOF(rest)}.` : advance ? ` Avance gardée : ${formatXOF(advance)}.` : " Tout est réglé."}`, data: { invoiceId: invoiceId ?? rows.at(-1)?.inv.id, rest, advance } };
  });
};
