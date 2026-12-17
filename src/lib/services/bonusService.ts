/** Primes d'équipe : enregistrer les taux, préparer, ajuster et valider la proposition du mois (DG seul). */
import { bonusFigures } from "../bonuses";
import { uid } from "../format";
import type { BonusProposal, BonusRules } from "../types";
import { audit, fail, must, produce, requireRole, type Service } from "./core";

export const saveBonusRules: Service<BonusRules> = (db, ctx, r) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "primes");
    for (const k of ["weekendPct", "outingPct", "overallPct"] as const) if (!(r[k] >= 0 && r[k] <= 50)) fail("Chaque taux est entre 0 et 50 %.");
    if (!(r.threshold >= 0)) fail("Seuil invalide.");
    const extras = (r.extras ?? []).filter((x) => x.label.trim() || x.pct);
    for (const x of extras) {
      if (!x.label.trim()) fail("Donnez un nom à chaque rubrique.");
      if (!(x.pct >= 0 && x.pct <= 50)) fail(`Rubrique « ${x.label} » : taux entre 0 et 50 %.`);
      if (x.basis === "categorie" && !x.category) fail(`Rubrique « ${x.label} » : choisissez la catégorie.`);
    }
    d.bonusRules = { ...r, extras: extras.length ? extras.map((x) => ({ ...x, id: x.id || uid("bx"), label: x.label.trim() })) : undefined };
    return { message: "Taux des primes enregistrés." };
  });

export const saveBonusProposal: Service<{ month: string; lines: { userId: string; final: number; note?: string }[]; validate?: boolean }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "primes");
    if (!/^\d{4}-\d{2}$/.test(input.month)) fail("Mois invalide.");
    const list = (d.bonusProposals = d.bonusProposals ?? []);
    const existing = list.find((p) => p.month === input.month);
    if (existing?.status === "validee") fail("Les primes de ce mois sont déjà validées.");
    const rules = d.bonusRules ?? { weekendPct: 5, outingPct: 5, overallPct: 0, threshold: 0 };
    const figs = bonusFigures(d, input.month, rules);
    const lines = figs.map((f) => {
      const adj = input.lines.find((l) => l.userId === f.userId);
      const final = adj ? Math.max(0, Math.round(adj.final)) : f.proposed;
      return { userId: f.userId, revenue: f.revenue, weekend: f.weekend, outings: f.outings, extras: Object.keys(f.extras).length ? f.extras : undefined, proposed: f.proposed, final, note: adj?.note?.trim() || undefined };
    });
    const p: BonusProposal = { id: existing?.id ?? uid("bon"), month: input.month, rules, lines, status: input.validate ? "validee" : "brouillon", createdAt: existing?.createdAt ?? ctx.now, createdById: existing?.createdById ?? ctx.user.id, validatedAt: input.validate ? ctx.now : undefined };
    d.bonusProposals = [p, ...list.filter((x) => x.month !== input.month)];
    audit(d, ctx, { module: "Finances", action: input.validate ? "Primes validées" : "Primes préparées", target: input.month, newValue: String(lines.reduce((s, l) => s + l.final, 0)) });
    return { message: input.validate ? "Primes du mois validées." : "Proposition enregistrée.", data: p.id };
  });

export const reopenBonusProposal: Service<{ month: string }> = (db, ctx, { month }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "primes");
    const p = must((d.bonusProposals ?? []).find((x) => x.month === month), "Proposition introuvable.");
    p.status = "brouillon";
    p.validatedAt = undefined;
    return { message: "Proposition rouverte." };
  });
