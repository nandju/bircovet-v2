/** Encaissements SIMULÉS : aucun mouvement d'argent réel. */
import { invoiceBalance, isActiveInvoice, paymentUnallocated, receivablePaid } from "../calc";
import { can } from "../permissions";
import { uid } from "../format";
import type { Payment, PaymentMethod, MobileOperator } from "../types";
import { audit, fail, must, nextCode, positive, produce, today, type Service } from "./core";
import { participantBalance } from "../trainings";
import { ensurePayer } from "./trainingsService";

export interface PaymentInput {
  clientId: string;
  amount: number;
  method: PaymentMethod;
  accountId: string;
  kind: Payment["kind"];
  allocations: { invoiceId?: string; receivableId?: string; amount: number }[];
  reference: string;
  note: string;
  opKey: string;
  operator?: MobileOperator;
  /** Paiement d'une formation (session et participant). */
  training?: { sessionId: string; participantId: string };
  /** Encaissement fait pendant une campagne. */
  campaignId?: string;
}

export const recordPayment: Service<PaymentInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!can(ctx.user.roleId, "encaissement", "create")) fail("Encaissement non autorisé.");
    if (!can(ctx.user.roleId, "finances", "figures") && !can(ctx.user.roleId, "finances", "create")) {
      const line = input.allocations[0];
      const inv = d.invoices.find(i => i.id === line?.invoiceId);
      if (!inv || inv.establishmentId !== ctx.establishmentId || input.allocations.length !== 1 || line.amount !== input.amount || line.receivableId)
        fail("Sélectionnez une facture de cet établissement et respectez son solde.");
    }
    if(d.voidReceipts?.some(x=>x.payment.opKey===input.opKey))fail("Cet encaissement a été annulé.");
    const existing = d.payments.find((p) => p.opKey === input.opKey);
    if (existing) return { message: "Paiement déjà enregistré — aucun double comptage.", data: existing.id };
    positive(input.amount, "Le montant");
    must(d.clients.find((c) => c.id === input.clientId), "Client requis.");
    const acc = must(d.accounts.find((a) => a.id === input.accountId), "Compte d'encaissement requis.");
    if (input.method === "especes" && acc.type !== "caisse") fail("Un paiement en espèces doit être affecté à une caisse.");
    if (input.method === "mobile_money" && acc.type !== "mobile_money") fail("Un paiement Mobile Money doit être affecté à un compte Mobile Money (simulé).");
    if (input.method !== "mobile_money") input = { ...input, operator: undefined };
    const allocated = input.allocations.reduce((s, a) => s + a.amount, 0);
    if (allocated > input.amount) fail("Le total affecté dépasse le montant encaissé.");
    for (const a of input.allocations) {
      if (a.amount <= 0) fail("Montant d'affectation invalide.");
      if (a.invoiceId) {
        const inv = must(d.invoices.find((i) => i.id === a.invoiceId));
        if (inv.clientId !== input.clientId) fail(`${inv.code} n'appartient pas à ce client.`);
        if (inv.kind !== "facture" || !isActiveInvoice(inv)) fail(`${inv.code} n'est pas une facture validée.`);
        const bal = invoiceBalance(d, inv);
        if (a.amount > bal) fail(`Affectation supérieure au solde de ${inv.code} (${bal}).`);
      }
      if (a.receivableId) {
        const r = must(d.openingReceivables.find((x) => x.id === a.receivableId));
        const rest = r.amount - receivablePaid(d, r.id);
        if (a.amount > rest) fail(`Affectation supérieure au reste dû de ${r.code} (${rest}).`);
      }
    }
    const id = uid("pay");
    const code = nextCode(d, "payment", "DEMO-ENC");
    d.payments.unshift({ ...input, id, code, date: today(ctx), userId: ctx.user.id });
    const over = input.amount - allocated;
    audit(d, ctx, { module: "Finances", action: "Encaissement simulé", target: code, newValue: `${input.amount} (${input.method})${over > 0 ? ` — non affecté : ${over}` : ""}` });
    return {
      message: over > 0 ? `Encaissement ${code} enregistré. ${over} F non affecté(s) (acompte / trop-perçu au crédit du client).` : `Encaissement ${code} enregistré (simulation).`,
      data: id,
    };
  });

/** Affecte un acompte / trop-perçu existant à une facture. */
export const allocatePayment: Service<{ paymentId: string; invoiceId: string; amount: number }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.payments.find((x) => x.id === input.paymentId));
    const inv = must(d.invoices.find((x) => x.id === input.invoiceId));
    positive(input.amount, "Le montant");
    if (inv.clientId !== p.clientId) fail("Client différent.");
    if (!isActiveInvoice(inv) || inv.kind !== "facture") fail("Facture non validée.");
    if (input.amount > paymentUnallocated(p)) fail("Montant supérieur au disponible non affecté.");
    if (input.amount > invoiceBalance(d, inv)) fail("Montant supérieur au solde de la facture.");
    p.allocations.push({ invoiceId: inv.id, amount: input.amount });
    audit(d, ctx, { module: "Finances", action: "Affectation d'acompte", target: `${p.code} → ${inv.code}`, newValue: String(input.amount) });
    return { message: "Acompte affecté à la facture." };
  });


/**
 * Paiement d'une formation : on choisit la session et le participant ; la fiche client du payeur est retrouvée
 * ou créée, et le paiement va sur sa facture si elle est validée, sinon il reste en avance (affectée plus tard).
 */
export const recordTrainingPayment: Service<{ sessionId: string; participantId: string; amount: number; method: PaymentMethod; accountId: string; reference: string; note?: string; opKey: string }, string> = (db, ctx, input) => {
  const existing = db.payments.find((p) => p.opKey === input.opKey);
  if (existing) return { ok: true, db, data: existing.id, message: "Paiement déjà enregistré — aucun double comptage." };
  const prep = produce<{ clientId: string; invoiceId?: string; balance: number; label: string }>(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === input.sessionId), "Session introuvable.");
    const p = must(s.participants.find((x) => x.id === input.participantId), "Participant introuvable.");
    if (p.status === "desiste") fail(`${p.name} s'est désisté : rétablissez son inscription avant d'encaisser.`);
    const payer = ensurePayer(d, ctx, p);
    if (p.status === "preinscrit") p.status = "confirme";
    const inv = p.invoiceId ? d.invoices.find((i) => i.id === p.invoiceId) : undefined;
    const usable = inv && inv.kind === "facture" && isActiveInvoice(inv) && inv.clientId === payer.id;
    s.history.push({ date: ctx.now, userId: ctx.user.id, action: `Paiement reçu : ${p.name} (${input.amount})` });
    return { data: { clientId: payer.id, invoiceId: usable ? inv!.id : undefined, balance: usable ? invoiceBalance(d, inv!) : 0, label: `${s.code} — ${p.name}` } };
  });
  if (!prep.ok) return prep as never;
  const { clientId, invoiceId, balance, label } = prep.data!;
  const alloc = invoiceId ? Math.min(input.amount, balance) : 0;
  const r = recordPayment(prep.db, ctx, {
    clientId,
    amount: input.amount,
    method: input.method,
    accountId: input.accountId,
    kind: alloc > 0 ? "reglement" : "acompte",
    allocations: alloc > 0 ? [{ invoiceId, amount: alloc }] : [],
    reference: input.reference,
    note: input.note?.trim() || `Formation ${label}`,
    opKey: input.opKey,
    training: { sessionId: input.sessionId, participantId: input.participantId },
  });
  if (!r.ok) return r;
  const s = r.db.sessions.find((x) => x.id === input.sessionId)!;
  const p = s.participants.find((x) => x.id === input.participantId)!;
  const b = participantBalance(r.db, s, p);
  return { ...r, message: `Paiement de ${p.name} enregistré${alloc > 0 ? " sur sa facture" : " (avance, à affecter à la facture une fois validée)"}. ${b.rest > 0 ? `Reste ${b.rest} F CFA.` : "Formation soldée."}` };
};

/** Affecte les avances « formation » aux factures validées des participants. */
export const allocateTrainingPayments: Service<{ sessionId: string }, number> = (db, ctx, { sessionId }) =>
  produce(db, (d) => {
    const s = must(d.sessions.find((x) => x.id === sessionId));
    let n = 0;
    for (const p of s.participants) {
      const inv = p.invoiceId ? d.invoices.find((i) => i.id === p.invoiceId) : undefined;
      if (!inv || inv.kind !== "facture" || !isActiveInvoice(inv)) continue;
      for (const pay of d.payments.filter((x) => x.training?.participantId === p.id && x.clientId === inv.clientId)) {
        const amt = Math.min(paymentUnallocated(pay), invoiceBalance(d, inv));
        if (amt <= 0) continue;
        pay.allocations.push({ invoiceId: inv.id, amount: amt });
        n++;
      }
    }
    if (!n) fail("Rien à affecter : pas d'avance en attente ou facture pas encore validée.");
    audit(d, ctx, { module: "Finances", action: "Affectation des avances de formation", target: s.code, newValue: `${n} affectation(s)` });
    return { message: `${n} avance(s) affectée(s) aux factures.`, data: n };
  });

/**
 * v102 : un règlement en plusieurs moyens (une partie en espèces, une partie en Mobile Money…). Chaque part devient un
 * encaissement sur son propre compte ; elles se partagent la facture (ou la créance) dans l'ordre. Tout ou rien.
 */
export interface SplitPart { amount: number; method: PaymentMethod; accountId: string; operator?: MobileOperator; reference?: string }
export const recordSplitPayment: Service<{ clientId: string; parts: SplitPart[]; invoiceId?: string; receivableId?: string; kind?: Payment["kind"]; note?: string; opKey: string }, string[]> = (db, ctx, input) => {
  const parts = input.parts.filter((p) => p.amount > 0);
  if (parts.length < 1) return { ok: false, error: "Indiquez au moins un montant." };
  let cur = db;
  let rest = Number.POSITIVE_INFINITY;
  if (input.invoiceId) {
    const inv = db.invoices.find((i) => i.id === input.invoiceId);
    if (inv) rest = invoiceBalance(db, inv);
  } else if (input.receivableId) {
    const r = db.openingReceivables.find((x) => x.id === input.receivableId);
    if (r) rest = r.amount - receivablePaid(db, r.id);
  }
  const ids: string[] = [];
  for (const [i, p] of parts.entries()) {
    const alloc = Math.min(p.amount, Math.max(0, rest));
    rest -= alloc;
    const r = recordPayment(cur, ctx, {
      clientId: input.clientId,
      amount: p.amount,
      method: p.method,
      operator: p.operator,
      accountId: p.accountId,
      kind: input.receivableId ? "ancienne_creance" : input.invoiceId ? (input.kind ?? "reglement") : "acompte",
      allocations: alloc > 0 ? [input.invoiceId ? { invoiceId: input.invoiceId, amount: alloc } : { receivableId: input.receivableId, amount: alloc }] : [],
      reference: p.reference ?? "",
      note: input.note ?? (parts.length > 1 ? `Règlement en ${parts.length} moyens` : ""),
      opKey: `${input.opKey}-${i}`,
    });
    if (!r.ok) return { ok: false, error: parts.length > 1 ? `Part ${i + 1} : ${r.error}` : r.error };
    cur = r.db;
    if (r.data) ids.push(r.data);
  }
  const total = parts.reduce((t, p) => t + p.amount, 0);
  return { ok: true, db: cur, data: ids, message: `Règlement de ${total.toLocaleString("fr-FR")} F enregistré en ${parts.length} moyen(s) de paiement.` };
};
