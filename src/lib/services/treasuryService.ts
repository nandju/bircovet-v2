/**
 * Trésorerie : banque et caisses de dépenses.
 * - Versement d'espèces en banque avec n° de bordereau (et photo), retrait, approvisionnement.
 * - Chèques et virements émis : déduits tout de suite du solde (solde réaliste),
 *   puis pointés « passés sur le relevé » pour rapprocher avec la banque.
 * - Caisse de dépenses confiée à un employé : plafond d'approvisionnement, seuil d'alerte,
 *   réapprovisionnement jusqu'au plafond, restitution du reste à la clôture.
 */
import { accountBalance, userName } from "../calc";
import { formatXOF, uid } from "../format";
import type { Account, ActionCtx, DemoDB, TransferKind } from "../types";
import { audit, fail, must, nextCode, notify, positive, produce, requireOnline, requireRole, today, type Service, checkOpenPeriod } from "./core";

type Photo = { name: string; dataUrl: string };

export const TRANSFER_KIND_LABEL: Record<TransferKind, string> = {
  virement: "Virement entre comptes",
  versement: "Versement en banque",
  retrait: "Retrait en espèces",
  approvisionnement: "Approvisionnement de caisse de dépenses",
  restitution: "Restitution d'une caisse de dépenses",
};

/* ───────────── Caisses de dépenses ───────────── */

export interface PettyState {
  acc: Account;
  balance: number;
  ceiling: number;
  alertAt: number;
  /** Montant à verser pour revenir au plafond. */
  topUp: number;
  low: boolean;
  /** Dépenses depuis le dernier approvisionnement. */
  spentSinceTopUp: number;
  lastTopUp?: string;
}

export function pettyState(db: DemoDB, acc: Account): PettyState {
  const balance = accountBalance(db, acc.id);
  const ceiling = acc.ceiling ?? 0;
  const alertAt = acc.alertAt ?? 0;
  const tops = db.accountTransfers.filter((t) => t.toAccountId === acc.id && t.kind === "approvisionnement").map((t) => t.date).sort();
  const lastTopUp = tops[tops.length - 1];
  const spentSinceTopUp = db.expenses.filter((e) => e.accountId === acc.id && e.status === "approuvee" && (!lastTopUp || e.date >= lastTopUp)).reduce((s, e) => s + e.amount, 0);
  return { acc, balance, ceiling, alertAt, topUp: Math.max(0, ceiling - balance), low: !acc.closedAt && alertAt > 0 && balance <= alertAt, spentSinceTopUp, lastTopUp };
}

export const pettyAccounts = (db: DemoDB, opts?: { holderId?: string; includeClosed?: boolean }) => db.accounts.filter((a) => a.type === "avance" && (opts?.includeClosed || !a.closedAt) && (!opts?.holderId || a.holderId === opts.holderId));

/** Prévient la direction (et le titulaire) quand une caisse de dépenses passe sous son seuil. Une fois par approvisionnement. */
export function checkPettyCash(d: DemoDB, ctx: ActionCtx, accountId: string) {
  const acc = d.accounts.find((a) => a.id === accountId);
  if (!acc || acc.type !== "avance" || acc.closedAt || !acc.alertAt) return;
  const bal = accountBalance(d, acc.id);
  if (bal > acc.alertAt || acc.alertedAt) return;
  acc.alertedAt = ctx.now;
  const toUserIds = [...new Set([...d.users.filter((u) => u.roleId === "dg" && u.active).map((u) => u.id), ...(acc.holderId ? [acc.holderId] : [])])];
  notify(d, ctx, {
    title: `Caisse « ${acc.name} » à réapprovisionner`,
    body: `Solde ${formatXOF(bal)} (seuil ${formatXOF(acc.alertAt)}). Pour revenir au plafond de ${formatXOF(acc.ceiling ?? 0)} : ${formatXOF(Math.max(0, (acc.ceiling ?? 0) - bal))}. Tenue par ${userName(d, acc.holderId)}.`,
    level: "alerte",
    link: "/finances/caisses-depenses",
    toUserIds,
  });
}

export interface PettyInput {
  id?: string;
  name: string;
  holderId: string;
  purpose?: string;
  ceiling: number;
  alertAt: number;
  endsOn?: string;
}

export const savePettyCash: Service<PettyInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "création d'une caisse de dépenses");
    if (!input.name.trim()) fail("Nom de la caisse requis.");
    const holder = must(d.users.find((u) => u.id === input.holderId && u.active), "Choisissez l'employé qui tient la caisse.");
    positive(input.ceiling, "Le plafond");
    if (!(input.alertAt >= 0) || input.alertAt >= input.ceiling) fail("Le seuil d'alerte doit être inférieur au plafond.");
    if (input.id) {
      const acc = must(d.accounts.find((a) => a.id === input.id && a.type === "avance"), "Caisse introuvable.");
      if (input.ceiling < accountBalance(d, acc.id)) fail(`Le plafond ne peut pas être inférieur au solde actuel (${formatXOF(accountBalance(d, acc.id))}).`);
      Object.assign(acc, { name: input.name.trim(), holderId: holder.id, purpose: input.purpose?.trim() || undefined, ceiling: input.ceiling, alertAt: input.alertAt, endsOn: input.endsOn || undefined });
      if (accountBalance(d, acc.id) > acc.alertAt!) delete acc.alertedAt;
      audit(d, ctx, { module: "Finances", action: "Caisse de dépenses modifiée", target: acc.name, newValue: `plafond ${input.ceiling} · seuil ${input.alertAt} · ${holder.name}` });
      return { message: "Caisse de dépenses mise à jour.", data: acc.id };
    }
    const id = uid("acc");
    d.accounts.push({ id, name: input.name.trim(), type: "avance", establishmentId: ctx.establishmentId, openingBalance: 0, openingDate: today(ctx), provider: "Espèces", holderId: holder.id, purpose: input.purpose?.trim() || undefined, ceiling: input.ceiling, alertAt: input.alertAt, endsOn: input.endsOn || undefined });
    audit(d, ctx, { module: "Finances", action: "Caisse de dépenses créée", target: input.name.trim(), newValue: `plafond ${input.ceiling} · seuil ${input.alertAt} · ${holder.name}` });
    notify(d, ctx, { title: "Caisse de dépenses confiée", body: `Vous tenez désormais la caisse « ${input.name.trim()} » (plafond ${formatXOF(input.ceiling)}).`, level: "info", link: "/ma-caisse", toUserIds: [holder.id] });
    return { message: `Caisse « ${input.name.trim()} » créée : approvisionnez-la pour la mettre en service.`, data: id };
  });

/** Réapprovisionne une caisse de dépenses, au plus jusqu'à son plafond. */
export const replenishPettyCash: Service<{ accountId: string; fromAccountId: string; amount: number; reference?: string; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "approvisionnement d'une caisse de dépenses");
    requireOnline(ctx, "Approvisionnement");
    const acc = must(d.accounts.find((a) => a.id === input.accountId && a.type === "avance"), "Caisse de dépenses introuvable.");
    if (acc.closedAt) fail("Cette caisse est clôturée.");
    const from = must(d.accounts.find((a) => a.id === input.fromAccountId), "Compte d'origine introuvable.");
    if (from.type === "avance") fail("Approvisionnez depuis la caisse principale, la banque ou le Mobile Money.");
    positive(input.amount, "Le montant");
    const bal = accountBalance(d, acc.id);
    if (acc.ceiling && bal + input.amount > acc.ceiling) fail(`Plafond de ${formatXOF(acc.ceiling)} dépassé : vous pouvez verser au plus ${formatXOF(Math.max(0, acc.ceiling - bal))}.`);
    if (accountBalance(d, from.id) < input.amount) fail(`Solde insuffisant sur ${from.name}.`);
    const code = nextCode(d, "transfer", "VIR");
    d.accountTransfers.unshift({ id: uid("trf"), code, date: today(ctx), fromAccountId: from.id, toAccountId: acc.id, amount: input.amount, fees: 0, userId: ctx.user.id, note: input.note?.trim() || `Approvisionnement de ${acc.name}`, kind: "approvisionnement", reference: input.reference?.trim() || undefined });
    delete acc.alertedAt;
    audit(d, ctx, { module: "Finances", action: "Approvisionnement de caisse de dépenses", target: acc.name, newValue: `${formatXOF(input.amount)} depuis ${from.name}` });
    if (acc.holderId && acc.holderId !== ctx.user.id) notify(d, ctx, { title: `Caisse « ${acc.name} » approvisionnée`, body: `${formatXOF(input.amount)} versés. Nouveau solde : ${formatXOF(bal + input.amount)}.`, level: "succes", link: "/ma-caisse", toUserIds: [acc.holderId] });
    return { message: `${code} : ${formatXOF(input.amount)} versés dans « ${acc.name} » (solde ${formatXOF(bal + input.amount)}).` };
  });

/** Clôture une caisse de dépenses (fin d'événement) : le reste revient sur un autre compte. */
export const closePettyCash: Service<{ accountId: string; toAccountId: string; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "clôture d'une caisse de dépenses");
    const acc = must(d.accounts.find((a) => a.id === input.accountId && a.type === "avance"), "Caisse introuvable.");
    if (acc.closedAt) fail("Caisse déjà clôturée.");
    if (d.expenses.some((e) => e.accountId === acc.id && e.status === "en_attente")) fail("Des dépenses de cette caisse attendent une décision.");
    const bal = accountBalance(d, acc.id);
    if (bal > 0) {
      const to = must(d.accounts.find((a) => a.id === input.toAccountId && a.type !== "avance"), "Choisissez le compte qui reçoit le reste.");
      d.accountTransfers.unshift({ id: uid("trf"), code: nextCode(d, "transfer", "VIR"), date: today(ctx), fromAccountId: acc.id, toAccountId: to.id, amount: bal, fees: 0, userId: ctx.user.id, note: input.note?.trim() || `Restitution de ${acc.name}`, kind: "restitution" });
    }
    acc.closedAt = ctx.now;
    audit(d, ctx, { module: "Finances", action: "Clôture de caisse de dépenses", target: acc.name, newValue: `reste restitué : ${formatXOF(Math.max(0, bal))}` });
    return { message: bal > 0 ? `Caisse clôturée : ${formatXOF(bal)} restitués.` : "Caisse clôturée." };
  });

/* ───────────── Banque ───────────── */

/** Versement d'espèces en banque, avec le n° de bordereau et la photo du reçu. */
export const bankDeposit: Service<{ fromAccountId: string; toAccountId: string; amount: number; reference: string; date?: string; note?: string; photos?: Photo[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil", "comptable"], "versement en banque");
    requireOnline(ctx, "Versement en banque");
    const from = must(d.accounts.find((a) => a.id === input.fromAccountId), "Caisse d'origine introuvable.");
    const to = must(d.accounts.find((a) => a.id === input.toAccountId), "Compte bancaire introuvable.");
    if (from.type !== "caisse" && from.type !== "mobile_money") fail("Le versement part d'une caisse (espèces) ou du Mobile Money.");
    if (to.type !== "banque") fail("Choisissez un compte bancaire.");
    positive(input.amount, "Le montant");
    if (!input.reference.trim()) fail("N° de bordereau de versement requis.");
    if ((input.photos?.length ?? 0) > 3) fail("3 photos au plus.");
    if (input.date && input.date > today(ctx)) fail("La date du versement ne peut pas être dans le futur.");
    checkOpenPeriod(d, ctx, input.date, "Versement");
    if (d.accountTransfers.some((t) => t.kind === "versement" && t.toAccountId === to.id && t.reference?.toLowerCase() === input.reference.trim().toLowerCase())) fail(`Le bordereau ${input.reference.trim()} est déjà enregistré.`);
    if (accountBalance(d, from.id) < input.amount) fail(`Solde insuffisant dans ${from.name} (${formatXOF(accountBalance(d, from.id))}).`);
    const code = nextCode(d, "transfer", "VIR");
    d.accountTransfers.unshift({
      id: uid("trf"),
      code,
      date: input.date || today(ctx),
      fromAccountId: from.id,
      toAccountId: to.id,
      amount: input.amount,
      fees: 0,
      userId: ctx.user.id,
      note: input.note?.trim() || `Versement en banque — bordereau ${input.reference.trim()}`,
      kind: "versement",
      reference: input.reference.trim(),
      photos: input.photos?.length ? input.photos.map((p) => ({ id: uid("pho"), name: p.name, dataUrl: p.dataUrl, addedById: ctx.user.id, addedAt: ctx.now })) : undefined,
    });
    audit(d, ctx, { module: "Finances", action: "Versement en banque", target: `${code} — bordereau ${input.reference.trim()}`, newValue: `${formatXOF(input.amount)} : ${from.name} → ${to.name}` });
    if (ctx.user.roleId !== "dg") notify(d, ctx, { title: "Versement en banque", body: `${ctx.user.name} a versé ${formatXOF(input.amount)} sur ${to.name} (bordereau ${input.reference.trim()}).`, level: "info", link: "/finances/banque", toRoles: ["dg"] });
    return { message: `Versement ${code} enregistré : ${formatXOF(input.amount)} sur ${to.name}.` };
  });

/** Retrait d'espèces à la banque vers une caisse. */
export const bankWithdrawal: Service<{ fromAccountId: string; toAccountId: string; amount: number; reference: string; fees?: number; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "retrait bancaire");
    const from = must(d.accounts.find((a) => a.id === input.fromAccountId && a.type === "banque"), "Compte bancaire introuvable.");
    const to = must(d.accounts.find((a) => a.id === input.toAccountId && a.type === "caisse"), "Caisse introuvable.");
    positive(input.amount, "Le montant");
    const fees = input.fees ?? 0;
    if (fees < 0) fail("Frais invalides.");
    if (accountBalance(d, from.id) < input.amount + fees) fail("Solde bancaire insuffisant.");
    const code = nextCode(d, "transfer", "VIR");
    d.accountTransfers.unshift({ id: uid("trf"), code, date: today(ctx), fromAccountId: from.id, toAccountId: to.id, amount: input.amount, fees, userId: ctx.user.id, note: input.note?.trim() || "Retrait en espèces", kind: "retrait", reference: input.reference.trim() || undefined });
    audit(d, ctx, { module: "Finances", action: "Retrait bancaire", target: code, newValue: formatXOF(input.amount) });
    return { message: `Retrait ${code} : ${formatXOF(input.amount)} vers ${to.name}.` };
  });

/** Pointe un chèque ou un virement émis comme passé (ou non) sur le relevé bancaire. */
export const setCleared: Service<{ kind: "depense" | "fournisseur"; id: string; paymentId?: string; cleared: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "comptable"], "rapprochement bancaire");
    if (input.kind === "depense") {
      const e = must(d.expenses.find((x) => x.id === input.id), "Dépense introuvable.");
      e.cleared = input.cleared;
    } else {
      const b = must((d.bills ?? []).find((x) => x.id === input.id), "Facture fournisseur introuvable.");
      const p = must(b.payments.find((x) => x.id === input.paymentId), "Paiement introuvable.");
      p.cleared = input.cleared;
    }
    return { message: input.cleared ? "Pointé : passé sur le relevé." : "Remis en attente de débit." };
  });

/* ───────────── Relevé d'un compte ───────────── */

export interface LedgerRow {
  key: string;
  date: string;
  label: string;
  detail?: string;
  amount: number;
  balance: number;
  /** Chèque ou virement émis pas encore passé sur le relevé. */
  pending?: { kind: "depense" | "fournisseur"; id: string; paymentId?: string; method: string; reference?: string };
  cleared?: boolean;
  photos?: { name: string; dataUrl: string }[];
}

/** Toutes les opérations d'un compte, avec le solde après chacune (la plus récente en premier). */
export function accountLedger(db: DemoDB, accountId: string): LedgerRow[] {
  const acc = db.accounts.find((a) => a.id === accountId);
  if (!acc) return [];
  const rows: Omit<LedgerRow, "balance">[] = [];
  const name = (id: string) => db.accounts.find((a) => a.id === id)?.name ?? "?";
  for (const p of db.payments) if (p.accountId === accountId) rows.push({ key: p.id, date: p.date, label: "Encaissement client", detail: `${db.clients.find((c) => c.id === p.clientId)?.name ?? ""}${p.reference ? ` · réf. ${p.reference}` : ""}`, amount: p.amount });
  for (const e of db.expenses)
    if (e.accountId === accountId && e.status === "approuvee") {
      const bankish = acc.type === "banque" && (e.method === "cheque" || e.method === "virement");
      rows.push({ key: e.id, date: e.date, label: `Dépense ${e.code}`, detail: `${e.label}${e.reference ? ` · ${e.method === "cheque" ? "chèque" : "réf."} ${e.reference}` : ""}`, amount: -e.amount, pending: bankish && !e.cleared ? { kind: "depense", id: e.id, method: e.method!, reference: e.reference } : undefined, cleared: bankish ? !!e.cleared : undefined, photos: e.photos });
    }
  for (const b of db.bills ?? [])
    for (const p of b.payments)
      if (p.accountId === accountId) {
        const bankish = acc.type === "banque" && (p.method === "cheque" || p.method === "virement");
        rows.push({ key: p.id, date: p.date.slice(0, 10), label: `Fournisseur ${b.code}`, detail: `${db.suppliers.find((s) => s.id === b.supplierId)?.name ?? ""}${p.reference ? ` · ${p.method === "cheque" ? "chèque" : "réf."} ${p.reference}` : ""}`, amount: -p.amount, pending: bankish && !p.cleared ? { kind: "fournisseur", id: b.id, paymentId: p.id, method: p.method, reference: p.reference } : undefined, cleared: bankish ? !!p.cleared : undefined });
      }
  for (const t of db.accountTransfers) {
    const label = TRANSFER_KIND_LABEL[t.kind ?? "virement"];
    if (t.fromAccountId === accountId) rows.push({ key: `${t.id}-o`, date: t.date, label, detail: `vers ${name(t.toAccountId)}${t.reference ? ` · réf. ${t.reference}` : ""}${t.fees ? ` · frais ${formatXOF(t.fees)}` : ""}`, amount: -(t.amount + t.fees), photos: t.photos });
    if (t.toAccountId === accountId) rows.push({ key: `${t.id}-i`, date: t.date, label, detail: `depuis ${name(t.fromAccountId)}${t.reference ? ` · bordereau ${t.reference}` : ""}`, amount: t.amount, photos: t.photos });
  }
  for (const f of db.fundings ?? []) {
    if (f.status === "annule") continue;
    const kind = f.kind === "capital" ? "Apport au capital" : f.kind === "pret" ? "Prêt reçu" : "Apport d'associé";
    if (f.accountId === accountId) rows.push({ key: f.id, date: f.date, label: `${kind} ${f.code}`, detail: `${f.lender}${f.reference ? ` · réf. ${f.reference}` : ""}`, amount: f.amount, photos: f.photos });
    for (const r of f.repayments) if (r.accountId === accountId) rows.push({ key: r.id, date: r.date, label: `Remboursement ${f.code}`, detail: `${f.lender}${r.reference ? ` · réf. ${r.reference}` : ""}`, amount: -r.amount });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  let bal = acc.openingBalance;
  const out = rows.map((r) => ({ ...r, balance: (bal += r.amount) }));
  return out.reverse();
}

/** Banque : solde réaliste (chèques émis déduits) et solde attendu sur le relevé (chèques pas encore débités). */
export function bankView(db: DemoDB, accountId: string) {
  const ledger = accountLedger(db, accountId);
  const book = accountBalance(db, accountId);
  const pending = ledger.filter((r) => r.pending);
  const pendingTotal = pending.reduce((s, r) => s - r.amount, 0);
  return { ledger, book, pending, pendingTotal, statement: book + pendingTotal };
}

/** v102 : frais prélevés par la banque (tenue de compte, commissions, agios, SMS, timbres…), lus sur le relevé. */
export const BANK_FEE_KINDS = ["Frais de tenue de compte", "Commission sur opération", "Agios et intérêts débiteurs", "Frais de carte", "Frais SMS et banque en ligne", "Frais de chéquier", "Timbre fiscal", "Autres frais bancaires"];
export const BANK_FEE_CATEGORY = "Frais bancaires";

export const recordBankFees: Service<{ accountId: string; date: string; lines: { label: string; amount: number }[]; reference?: string; photos?: Photo[] }, number> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "comptable"], "frais bancaires");
    const acc = must(d.accounts.find((a) => a.id === input.accountId && a.type === "banque"), "Compte bancaire introuvable.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date > today(ctx)) fail("Date du relevé invalide.");
    checkOpenPeriod(d, ctx, input.date, "Frais bancaires");
    const lines = input.lines.filter((l) => l.amount > 0 && l.label.trim());
    if (!lines.length) fail("Indiquez au moins un frais et son montant.");
    if (!d.settings.expenseCategories.includes(BANK_FEE_CATEGORY)) d.settings.expenseCategories.push(BANK_FEE_CATEGORY);
    for (const l of lines) {
      d.expenses.unshift({
        id: uid("exp"), code: nextCode(d, "expense", "DEP"), date: input.date, accountId: acc.id, category: BANK_FEE_CATEGORY, detail: l.label.trim(), label: l.label.trim(), amount: Math.round(l.amount),
        status: "approuvee", requestedById: ctx.user.id, decidedById: ctx.user.id, decidedAt: ctx.now, withinDelegation: true, method: "virement", reference: input.reference?.trim() || undefined,
        cleared: true, nature: "fixe", photos: input.photos?.length ? input.photos.map((p) => ({ id: uid("ph"), name: p.name, dataUrl: p.dataUrl, addedById: ctx.user.id, addedAt: ctx.now })) : undefined,
      });
    }
    const total = lines.reduce((t, l) => t + Math.round(l.amount), 0);
    audit(d, ctx, { module: "Finances", action: "Frais bancaires enregistrés", target: acc.name, newValue: `${formatXOF(total)} · relevé du ${input.date}` });
    return { data: total, message: `${formatXOF(total)} de frais bancaires enregistrés sur ${acc.name} : le solde suit maintenant le relevé.` };
  });
