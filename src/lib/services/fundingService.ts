/**
 * Apports des associés et prêts : renforcer la trésorerie sans fausser le chiffre d'affaires.
 * - Compte courant d'associé : prêté par l'associé, remboursable (SYSCOHADA : compte 46).
 * - Apport au capital : non remboursable, augmente les droits de l'associé (compte 10).
 * - Prêt d'une banque ou d'un tiers : remboursable selon l'échéance (compte 16).
 * Aucune de ces entrées n'est une recette : elles n'entrent ni dans le CA ni dans le résultat.
 */
import { accountBalance } from "../calc";
import { formatXOF, uid } from "../format";
import type { DemoDB, Funding, FundingKind } from "../types";
import { audit, fail, must, nextCode, positive, produce, requireOnline, requireRole, today, type Service, checkOpenPeriod } from "./core";

export const FUNDING_KIND: Record<FundingKind, { label: string; short: string; account: string; repayable: boolean; help: string }> = {
  compte_courant: { label: "Apport en compte courant d'associé", short: "Compte courant d'associé", account: "46 — Associés, comptes courants", repayable: true, help: "L'associé prête à la clinique ; elle le rembourse quand la trésorerie le permet." },
  capital: { label: "Apport au capital", short: "Capital", account: "10 — Capital", repayable: false, help: "Augmente le capital et les droits de l'associé ; pas de remboursement. Formalités chez le notaire ou au greffe." },
  pret: { label: "Prêt (banque ou tiers)", short: "Prêt", account: "16 — Emprunts", repayable: true, help: "Dette à rembourser selon l'échéancier convenu." },
};

export const fundingRepaid = (f: Funding) => f.repayments.reduce((s, r) => s + r.amount, 0);
export const fundingRemaining = (f: Funding) => (f.status === "annule" || !FUNDING_KIND[f.kind].repayable ? 0 : Math.max(0, f.amount - fundingRepaid(f)));

/** Totaux pour le tableau de bord : argent apporté, encore dû, déjà remboursé, échéances dépassées. */
export function fundingTotals(db: DemoDB, todayIso: string) {
  const live = (db.fundings ?? []).filter((f) => f.status !== "annule");
  const owed = live.reduce((s, f) => s + fundingRemaining(f), 0);
  return {
    contributed: live.reduce((s, f) => s + f.amount, 0),
    owed,
    repaid: live.reduce((s, f) => s + fundingRepaid(f), 0),
    capital: live.filter((f) => f.kind === "capital").reduce((s, f) => s + f.amount, 0),
    overdue: live.filter((f) => fundingRemaining(f) > 0 && f.dueDate && f.dueDate < todayIso),
    /** Part de la trésorerie qui vient d'apports encore dus (ou du capital apporté). */
    inTreasury: live.reduce((s, f) => s + (FUNDING_KIND[f.kind].repayable ? fundingRemaining(f) : f.amount), 0),
  };
}

export interface FundingInput {
  kind: FundingKind;
  lender: string;
  amount: number;
  accountId: string;
  date?: string;
  reference?: string;
  note?: string;
  dueDate?: string;
  interestRate?: number;
  photos?: { name: string; dataUrl: string }[];
}

export const recordFunding: Service<FundingInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "enregistrement d'un apport");
    requireOnline(ctx, "Apport");
    if (!FUNDING_KIND[input.kind]) fail("Type d'apport inconnu.");
    if (!input.lender.trim()) fail("Indiquez l'associé ou le prêteur.");
    positive(input.amount, "Le montant");
    const acc = must(d.accounts.find((a) => a.id === input.accountId && !a.closedAt), "Compte qui reçoit l'argent introuvable.");
    if (acc.type === "avance") fail("Versez l'apport sur la caisse principale, la banque ou le Mobile Money.");
    const date = input.date || today(ctx);
    if (date > today(ctx)) fail("La date de l'apport ne peut pas être dans le futur.");
    checkOpenPeriod(d, ctx, date, "Apport");
    if (input.dueDate && input.dueDate <= date) fail("L'échéance de remboursement doit être après la date de l'apport.");
    if (input.kind === "capital" && input.dueDate) fail("Un apport au capital ne se rembourse pas : pas d'échéance.");
    if (input.interestRate !== undefined && (input.interestRate < 0 || input.interestRate > 50)) fail("Taux d'intérêt invalide.");
    if ((input.photos?.length ?? 0) > 3) fail("3 justificatifs au plus.");
    const id = uid("fnd");
    const code = nextCode(d, "funding", "APP");
    (d.fundings = d.fundings ?? []).unshift({
      id,
      code,
      kind: input.kind,
      lender: input.lender.trim(),
      date,
      amount: input.amount,
      accountId: acc.id,
      reference: input.reference?.trim() || undefined,
      note: input.note?.trim() || undefined,
      dueDate: input.kind === "capital" ? undefined : input.dueDate || undefined,
      interestRate: input.kind === "capital" ? undefined : input.interestRate || undefined,
      photos: input.photos?.length ? input.photos.map((p) => ({ id: uid("pho"), name: p.name, dataUrl: p.dataUrl, addedById: ctx.user.id, addedAt: ctx.now })) : undefined,
      repayments: [],
      status: "en_cours",
      createdById: ctx.user.id,
      createdAt: ctx.now,
    });
    audit(d, ctx, { module: "Finances", action: FUNDING_KIND[input.kind].label, target: `${code} — ${input.lender.trim()}`, newValue: `${formatXOF(input.amount)} sur ${acc.name}` });
    return { message: `${code} : ${formatXOF(input.amount)} de ${input.lender.trim()} sur ${acc.name}. Trésorerie renforcée, sans effet sur le chiffre d'affaires.`, data: id };
  });

export const repayFunding: Service<{ id: string; amount: number; accountId: string; date?: string; reference?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "remboursement d'un apport");
    requireOnline(ctx, "Remboursement");
    const f = must((d.fundings ?? []).find((x) => x.id === input.id), "Apport introuvable.");
    if (f.status !== "en_cours") fail(f.status === "rembourse" ? "Cet apport est déjà entièrement remboursé." : "Apport annulé.");
    if (!FUNDING_KIND[f.kind].repayable) fail("Un apport au capital ne se rembourse pas (une réduction de capital passe par une décision des associés).");
    positive(input.amount, "Le montant");
    const left = fundingRemaining(f);
    if (input.amount > left) fail(`Il reste ${formatXOF(left)} à rembourser.`);
    const acc = must(d.accounts.find((a) => a.id === input.accountId && a.type !== "avance"), "Compte de paiement introuvable.");
    if (accountBalance(d, acc.id) < input.amount) fail(`Solde insuffisant sur ${acc.name}.`);
    const date = input.date || today(ctx);
    if (date < f.date) fail("Le remboursement ne peut pas précéder l'apport.");
    checkOpenPeriod(d, ctx, date, "Remboursement");
    f.repayments.push({ id: uid("rmb"), date, amount: input.amount, accountId: acc.id, reference: input.reference?.trim() || undefined, byId: ctx.user.id });
    if (fundingRemaining(f) === 0) f.status = "rembourse";
    audit(d, ctx, { module: "Finances", action: "Remboursement d'apport", target: `${f.code} — ${f.lender}`, newValue: `${formatXOF(input.amount)} depuis ${acc.name}` });
    return { message: f.status === "rembourse" ? `${f.code} entièrement remboursé à ${f.lender}.` : `Remboursement enregistré : reste ${formatXOF(fundingRemaining(f))} à rembourser.` };
  });

/** Annule une saisie erronée (seulement sans remboursement). */
export const cancelFunding: Service<{ id: string; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "annulation d'un apport");
    const f = must((d.fundings ?? []).find((x) => x.id === input.id), "Apport introuvable.");
    if (f.status === "annule") fail("Déjà annulé.");
    if (f.repayments.length) fail("Des remboursements sont enregistrés : l'apport ne peut plus être annulé.");
    if (!input.reason.trim()) fail("Motif de l'annulation requis.");
    if (accountBalance(d, f.accountId) < f.amount) fail("L'argent de cet apport a déjà été utilisé : annulation impossible (enregistrez plutôt un remboursement).");
    f.status = "annule";
    f.cancelReason = input.reason.trim();
    audit(d, ctx, { module: "Finances", action: "Annulation d'apport", target: f.code, reason: input.reason.trim() });
    return { message: `${f.code} annulé.` };
  });
