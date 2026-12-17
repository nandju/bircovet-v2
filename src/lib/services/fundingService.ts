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
    /** Part de la trésorerie qui vient d'apports encore dus (ou du capital apporté), hors apports d'avant Cliva déjà consommés. */
    inTreasury: live.filter((f) => !f.historical).reduce((s, f) => s + (FUNDING_KIND[f.kind].repayable ? fundingRemaining(f) : f.amount), 0),
    /** Apports d'avant Cliva (déjà consommés) : montant apporté et ce qui reste dû. */
    historical: live.filter((f) => f.historical).reduce((s, f) => s + f.amount, 0),
    historicalOwed: live.filter((f) => f.historical).reduce((s, f) => s + fundingRemaining(f), 0),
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
  /** Apport fait avant Cliva, déjà consommé (aucun effet sur les caisses), et ce qui a déjà été remboursé à l'époque. */
  historical?: boolean;
  repaidBefore?: number;
}

export const recordFunding: Service<FundingInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "enregistrement d'un apport");
    requireOnline(ctx, "Apport");
    if (!FUNDING_KIND[input.kind]) fail("Type d'apport inconnu.");
    if (!input.lender.trim()) fail("Indiquez l'associé ou le prêteur.");
    positive(input.amount, "Le montant");
    const hist = !!input.historical;
    const acc = hist ? must(d.accounts.find((a) => a.id === input.accountId) ?? d.accounts.find((a) => a.type !== "avance"), "Aucun compte.") : must(d.accounts.find((a) => a.id === input.accountId && !a.closedAt), "Compte qui reçoit l'argent introuvable.");
    if (!hist && acc.type === "avance") fail("Versez l'apport sur la caisse principale, la banque ou le Mobile Money.");
    const date = input.date || today(ctx);
    if (date > today(ctx)) fail("La date de l'apport ne peut pas être dans le futur.");
    if (hist && !input.date) fail("Indiquez la date de l'apport d'avant Cliva.");
    if (!hist) checkOpenPeriod(d, ctx, date, "Apport");
    const before = Math.max(0, Math.round(input.repaidBefore ?? 0));
    if (before && !hist) fail("Un remboursement « avant Cliva » ne concerne qu'un apport d'avant Cliva.");
    if (before && !FUNDING_KIND[input.kind].repayable) fail("Un apport au capital ne se rembourse pas.");
    if (before > input.amount) fail("Le montant déjà remboursé dépasse l'apport.");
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
      repayments: before ? [{ id: uid("rmb"), date, amount: before, accountId: acc.id, reference: "Avant Cliva", byId: ctx.user.id, historical: true }] : [],
      historical: hist || undefined,
      status: before && before >= input.amount ? "rembourse" : "en_cours",
      createdById: ctx.user.id,
      createdAt: ctx.now,
    });
    audit(d, ctx, { module: "Finances", action: `${FUNDING_KIND[input.kind].label}${hist ? " (avant Cliva)" : ""}`, target: `${code} — ${input.lender.trim()}`, newValue: hist ? `${formatXOF(input.amount)} déjà consommé${before ? `, ${formatXOF(before)} déjà remboursé` : ""}` : `${formatXOF(input.amount)} sur ${acc.name}` });
    if (hist) {
      const f = d.fundings!.find((x) => x.id === id)!;
      return { message: `${code} : apport d'avant Cliva noté (${formatXOF(input.amount)}, déjà consommé, sans effet sur les caisses)${FUNDING_KIND[input.kind].repayable ? ` · reste dû : ${formatXOF(fundingRemaining(f))}` : ""}.`, data: id };
    }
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
