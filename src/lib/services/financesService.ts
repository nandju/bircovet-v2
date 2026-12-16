import { natureOfCategory } from "../fixedCharges";
import { findLine, lineUsage } from "../budgets";
import { accountBalance } from "../calc";
import { uid } from "../format";
import { isHttpUrl } from "../protocols";
import type { PaymentMethod } from "../types";
import { checkPettyCash } from "./treasuryService";
import { audit, fail, must, nextCode, notify, positive, produce, requireOnline, requireRole, today, type Service, checkOpenPeriod } from "./core";

/** Dépense : approuvée d'office si dans la délégation, sinon circuit de validation DG. */
export const createExpense: Service<{ accountId: string; category: string; detail?: string; budgetLineId?: string; label: string; amount: number; date: string; attachmentName?: string; attachmentDataUrl?: string; projectId?: string; campaignId?: string; proofLinks?: { label: string; url: string }[]; photos?: { name: string; dataUrl: string }[]; method?: PaymentMethod; reference?: string; nature?: "fixe" | "variable"; fixedChargeId?: string; fixedPeriod?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const acc = must(d.accounts.find((a) => a.id === input.accountId), "Compte requis.");
    // Caisse de dépenses : son titulaire y saisit ses dépenses, quel que soit son rôle.
    const holder = acc.type === "avance" && acc.holderId === ctx.user.id;
    if (acc.type === "avance" && !holder && ctx.user.roleId !== "dg") fail(`Seul ${d.users.find((u) => u.id === acc.holderId)?.name ?? "le titulaire"} ou le DG dépense sur la caisse « ${acc.name} ».`);
    if (!holder) requireRole(ctx, ["dg", "accueil"], "saisie de dépense");
    if (acc.closedAt) fail("Cette caisse de dépenses est clôturée.");
    checkOpenPeriod(d, ctx, input.date, "Dépense");
    if (input.method === "cheque" && !input.reference?.trim()) fail("N° de chèque requis.");
    if (input.method === "cheque" && acc.type !== "banque") fail("Un chèque se tire sur un compte bancaire.");
    for (const l of input.proofLinks ?? []) if (!isHttpUrl(l.url)) fail(`Lien de preuve invalide : ${l.url || "(vide)"}`);
    if ((input.photos?.length ?? 0) > 6) fail("6 photos maximum par dépense.");
    if (input.projectId) {
      const p = must((d.projects ?? []).find((x) => x.id === input.projectId), "Projet introuvable.");
      if (p.status === "termine") fail("Ce projet est terminé : rouvrez-le pour y imputer une dépense.");
    }
    positive(input.amount, "Le montant");
    if (!input.label.trim()) fail("Libellé requis.");
    // Hors budget validé (ou dépassement de la ligne imputée) : validation du DG obligatoire.
    const line = findLine(d, input.budgetLineId);
    const inBudget = !!line && line.budget.status === "valide" && lineUsage(d, line.line).left >= input.amount;
    const within = input.amount <= d.settings.expenseDelegationAmount && (inBudget || !input.budgetLineId);
    // L'argent d'une caisse de dépenses est déjà sorti : la dépense est toujours déduite, la direction est prévenue au-delà de la délégation.
    const auto = within || ctx.user.roleId === "dg" || acc.type === "avance";
    if (auto && accountBalance(d, input.accountId) < input.amount) fail("Solde du compte insuffisant (simulation).");
    const code = nextCode(d, "expense", "DEP");
    d.expenses.unshift({
      id: uid("exp"),
      code,
      date: input.date || today(ctx),
      accountId: input.accountId,
      category: input.category,
      detail: input.detail || undefined,
      budgetLineId: input.budgetLineId || undefined,
      label: input.label,
      amount: input.amount,
      status: auto ? "approuvee" : "en_attente",
      requestedById: ctx.user.id,
      decidedById: auto ? ctx.user.id : undefined,
      decidedAt: auto ? ctx.now : undefined,
      withinDelegation: within,
      confidential: input.category === "Salaires",
      attachmentName: input.attachmentName,
      attachmentDataUrl: input.attachmentDataUrl,
      projectId: input.projectId || undefined,
      campaignId: input.campaignId || undefined,
      proofLinks: input.proofLinks?.length ? input.proofLinks.map((l) => ({ id: uid("prf"), label: l.label.trim() || "Preuve", url: l.url.trim(), addedById: ctx.user.id, addedAt: ctx.now })) : undefined,
      photos: input.photos?.length ? input.photos.map((x) => ({ id: uid("pho"), name: x.name, dataUrl: x.dataUrl, addedById: ctx.user.id, addedAt: ctx.now })) : undefined,
      method: input.method,
      reference: input.reference?.trim() || undefined,
      nature: input.nature,
      fixedChargeId: input.fixedChargeId,
      fixedPeriod: input.fixedPeriod,
    });
    if (input.fixedChargeId && d.expenses.some((e, i) => i > 0 && e.fixedChargeId === input.fixedChargeId && e.fixedPeriod === input.fixedPeriod && e.status !== "rejetee")) fail("Cette échéance est déjà réglée.");
    if (acc.type === "avance" && !within && ctx.user.roleId !== "dg") notify(d, ctx, { title: `Dépense importante sur « ${acc.name} »`, body: `${code} — ${input.label} : ${input.amount.toLocaleString("fr-FR")} F (au-delà de la délégation).`, level: "info", link: "/finances/caisses-depenses", toRoles: ["dg"] });
    checkPettyCash(d, ctx, acc.id);
    if (!auto) notify(d, ctx, { title: "Dépense hors délégation", body: `${code} — ${input.label} (${input.amount} F) attend une validation DG.`, level: "info", link: "/finances/depenses" });
    audit(d, ctx, { module: "Finances", action: "Saisie de dépense", target: code, newValue: String(input.amount), decision: auto ? "Dans la délégation" : "Hors délégation — en attente DG" });
    return { message: auto ? `Dépense ${code} enregistrée.` : `Dépense ${code} hors délégation : soumise à la validation du DG.` };
  });


/** Plusieurs dépenses d'un coup (même compte, même date) : tout passe ou rien n'est enregistré. */
export const createExpenses: Service<{ accountId: string; date: string; campaignId?: string; lines: { label: string; category: string; detail?: string; amount: number }[] }, number> = (db, ctx, input) => {
  const lines = input.lines.filter((l) => l.label.trim() || l.amount > 0);
  if (!lines.length) return { ok: false, error: "Ajoutez au moins une dépense." };
  let cur = db;
  const codes: string[] = [];
  for (const [i, l] of lines.entries()) {
    if (!l.label.trim()) return { ok: false, error: `Ligne ${i + 1} : libellé requis.` };
    if (!(l.amount > 0)) return { ok: false, error: `Ligne ${i + 1} (${l.label}) : montant requis.` };
    const r = createExpense(cur, ctx, { accountId: input.accountId, date: input.date, campaignId: input.campaignId, label: l.label.trim(), category: l.category || "Divers", detail: l.detail, amount: l.amount, nature: natureOfCategory(l.category) });
    if (!r.ok) return { ok: false, error: `Ligne ${i + 1} (${l.label}) : ${r.error}` };
    cur = r.db;
    codes.push(cur.expenses[0].code);
  }
  const total = lines.reduce((t, l) => t + l.amount, 0);
  const waiting = cur.expenses.slice(0, lines.length).filter((e) => e.status === "en_attente").length;
  return { ok: true, db: cur, data: lines.length, message: `${lines.length} dépense${lines.length > 1 ? "s" : ""} enregistrée${lines.length > 1 ? "s" : ""} (${codes[0]}${codes.length > 1 ? ` à ${codes[codes.length - 1]}` : ""}) : ${total.toLocaleString("fr-FR")} F${waiting ? ` · ${waiting} attend${waiting > 1 ? "ent" : ""} la validation du DG` : ""}.` };
};

export const decideExpense: Service<{ id: string; approve: boolean; note: string }> = (db, ctx, { id, approve, note }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "validation de dépense");
    requireOnline(ctx, "Décision financière");
    const e = must(d.expenses.find((x) => x.id === id));
    if (e.status !== "en_attente") fail("Déjà traitée.");
    checkOpenPeriod(d, ctx, e.date, "Validation de dépense");
    if (approve && accountBalance(d, e.accountId) < e.amount) fail("Solde du compte insuffisant (simulation).");
    e.status = approve ? "approuvee" : "rejetee";
    e.decidedById = ctx.user.id;
    e.decidedAt = ctx.now;
    if (approve) checkPettyCash(d, ctx, e.accountId);
    audit(d, ctx, { module: "Finances", action: "Décision sur dépense", target: e.code, reason: note, decision: approve ? "Approuvée" : "Rejetée" });
    return { message: approve ? "Dépense approuvée." : "Dépense rejetée." };
  });

/** Transfert entre comptes : ni recette ni charge pour son montant principal (seuls les frais sont une charge). */
export const createAccountTransfer: Service<{ fromAccountId: string; toAccountId: string; amount: number; fees: number; note: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "transfert entre comptes");
    positive(input.amount, "Le montant");
    if (input.fromAccountId === input.toAccountId) fail("Comptes source et destination identiques.");
    if (input.fees < 0) fail("Frais invalides.");
    if (accountBalance(d, input.fromAccountId) < input.amount + input.fees) fail("Solde insuffisant sur le compte source (simulation).");
    const code = nextCode(d, "transfer", "VIR");
    d.accountTransfers.unshift({ id: uid("trf"), code, date: today(ctx), ...input, userId: ctx.user.id });
    audit(d, ctx, { module: "Finances", action: "Transfert entre comptes", target: code, newValue: `${input.amount} (+ frais ${input.fees})` });
    return { message: `Transfert ${code} enregistré (simulation, non comptabilisé comme recette ni dépense).` };
  });

export const closeCash: Service<{ accountId: string; counted: number; note: string; adjust?: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil"], "clôture de caisse");
    const acc = must(d.accounts.find((a) => a.id === input.accountId));
    if (acc.type !== "caisse") fail("La clôture concerne une caisse.");
    if (input.counted < 0) fail("Montant compté invalide.");
    if (d.closings.some((c) => c.accountId === acc.id && c.date === today(ctx))) fail("La caisse a déjà été clôturée aujourd'hui.");
    const expected = accountBalance(d, acc.id);
    const diff = input.counted - expected;
    if (diff !== 0 && !input.note.trim()) fail("Un écart de caisse doit être justifié.");
    // Par défaut, l'écart justifié corrige le solde (sinon il reste seulement noté).
    d.closings.unshift({ id: uid("clo"), date: today(ctx), accountId: acc.id, expected, counted: input.counted, userId: ctx.user.id, note: input.note, ...(diff !== 0 && input.adjust !== false ? { adjusted: true } : {}) });
    audit(d, ctx, { module: "Finances", action: "Clôture de caisse", target: acc.name, oldValue: String(expected), newValue: String(input.counted), reason: input.note });
    return { message: diff === 0 ? "Caisse clôturée sans écart." : `Caisse clôturée avec un écart de ${diff} F (justifié)${input.adjust !== false ? " : le solde repart du montant compté" : ""}.` };
  });

export const requestCredit: Service<{ clientId: string; ceiling: number; dueDate: string; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    positive(input.ceiling, "Le plafond");
    if (!input.reason.trim()) fail("Motif requis.");
    if (!input.dueDate || input.dueDate <= today(ctx)) fail("Échéance future requise.");
    must(d.clients.find((c) => c.id === input.clientId), "Client requis.");
    if (d.credits.some((c) => c.clientId === input.clientId && c.status === "en_attente")) fail("Une demande est déjà en attente pour ce client.");
    const code = nextCode(d, "credit", "CRD");
    d.credits.unshift({ id: uid("crd"), code, ...input, requestedById: ctx.user.id, date: today(ctx), status: "en_attente", history: [{ date: ctx.now, userId: ctx.user.id, action: "Demande de crédit créée", note: input.reason }] });
    notify(d, ctx, { title: "Crédit en attente DG", body: `${code} : plafond ${input.ceiling} F.`, level: "info", link: "/finances/credits" });
    audit(d, ctx, { module: "Finances", action: "Demande de crédit", target: code, newValue: String(input.ceiling), reason: input.reason });
    return { message: `Demande ${code} transmise : autorisation préalable du DG requise.` };
  });

export const decideCredit: Service<{ id: string; approve: boolean; note: string }> = (db, ctx, { id, approve, note }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "autorisation de crédit");
    requireOnline(ctx, "Autorisation de crédit");
    const c = must(d.credits.find((x) => x.id === id));
    if (c.status !== "en_attente") fail("Demande déjà traitée.");
    if (!note.trim()) fail("Un commentaire de décision est requis.");
    c.status = approve ? "approuve" : "refuse";
    c.decidedById = ctx.user.id;
    c.decidedAt = ctx.now;
    c.decisionNote = note;
    c.history.push({ date: ctx.now, userId: ctx.user.id, action: approve ? "Crédit approuvé" : "Crédit refusé", note });
    audit(d, ctx, { module: "Finances", action: "Décision de crédit", target: c.code, oldValue: "En attente DG", newValue: approve ? "Approuvé" : "Refusé", reason: note, decision: approve ? "Approuvé" : "Refusé" });
    return { message: approve ? "Crédit approuvé par le DG." : "Crédit refusé." };
  });

export const createOpeningReceivable: Service<{ clientId: string; label: string; amount: number; originDate: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "saisie de solde d'ouverture");
    positive(input.amount, "Le montant");
    if (!input.originDate) fail("Date d'origine requise.");
    const code = nextCode(d, "receivable", "SOI");
    d.openingReceivables.unshift({ id: uid("or"), code, ...input });
    audit(d, ctx, { module: "Finances", action: "Créance d'ouverture", target: code, newValue: String(input.amount) });
    return { message: `Créance d'ouverture ${code} enregistrée (distincte des ventes nouvelles).` };
  });

export const setOpeningBalance: Service<{ accountId: string; amount: number; date: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "solde d'ouverture");
    requireOnline(ctx, "Changement de politique financière");
    const a = must(d.accounts.find((x) => x.id === input.accountId));
    const old = a.openingBalance;
    a.openingBalance = input.amount;
    a.openingDate = input.date;
    audit(d, ctx, { module: "Finances", action: "Solde d'ouverture", target: a.name, oldValue: String(old), newValue: String(input.amount) });
    return { message: "Solde d'ouverture mis à jour." };
  });

/** Nouveau compte de trésorerie (caisse, banque, mobile money). */
export const createAccount: Service<{ name: string; type: "caisse" | "banque" | "mobile_money"; establishmentId: string; openingBalance: number; provider?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "création de compte");
    if (!input.name.trim()) fail("Nom requis.");
    if (d.accounts.some((a) => a.name.trim().toLowerCase() === input.name.trim().toLowerCase())) fail("Un compte porte déjà ce nom.");
    if (input.openingBalance < 0) fail("Solde d'ouverture invalide.");
    const id = uid("acc");
    d.accounts.push({ id, name: input.name.trim(), type: input.type, establishmentId: input.establishmentId, openingBalance: input.openingBalance || 0, openingDate: ctx.now.slice(0, 10), provider: input.provider?.trim() || "" });
    audit(d, ctx, { module: "Finances", action: "Création de compte", target: input.name.trim() });
    return { message: `${input.type === "caisse" ? "Caisse" : "Compte"} « ${input.name.trim()} » créé(e).`, data: id };
  });
