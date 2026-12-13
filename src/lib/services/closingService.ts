/** Clôture du mois : contrôles, chiffres figés pour le comptable, verrouillage de la période. */
import { uid } from "../format";
import { monthEnd, monthSnapshot, prevMonth } from "../monthClosing";
import { audit, fail, produce, requireRole, type Service } from "./core";

export const closeMonth: Service<{ month: string; checks: Record<string, boolean>; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "comptable", "comptabilite"], "clôture du mois");
    if (!/^\d{4}-\d{2}$/.test(input.month)) fail("Mois invalide.");
    const now = ctx.now.slice(0, 7);
    if (input.month >= now) fail("On ne clôture qu'un mois terminé.");
    d.monthClosings ??= [];
    if (d.monthClosings.some((m) => m.month === input.month && !m.reopenedAt)) fail("Ce mois est déjà clôturé.");
    const missing = Object.entries(input.checks).filter(([, v]) => !v).length;
    if (missing && ctx.user.roleId !== "dg") fail("Tous les contrôles doivent être cochés (ou le DG clôture en connaissance de cause).");
    if (missing && !input.note?.trim()) fail("Des contrôles ne sont pas cochés : expliquez pourquoi dans la note.");
    d.monthClosings.unshift({ id: uid("mcl"), month: input.month, closedAt: ctx.now, byId: ctx.user.id, checks: input.checks, note: input.note?.trim() || undefined, snapshot: monthSnapshot(d, input.month, ctx.now.slice(0, 10)) });
    const end = monthEnd(input.month);
    if (!d.settings.lockedUntil || d.settings.lockedUntil < end) d.settings.lockedUntil = end;
    audit(d, ctx, { module: "Finances", action: "Clôture du mois", target: input.month, newValue: `verrouillé jusqu'au ${end}` });
    return { message: `Mois clôturé : plus aucune opération datée jusqu'au ${end.split("-").reverse().join("/")}, sauf par le DG.` };
  });

/** Rouvrir un mois clôturé (DG, avec motif) : la période redevient modifiable à partir de ce mois. */
export const reopenMonth: Service<{ month: string; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "réouverture d'un mois");
    if (!input.reason.trim()) fail("Motif requis.");
    const m = (d.monthClosings ?? []).find((x) => x.month === input.month && !x.reopenedAt);
    if (!m) fail("Ce mois n'est pas clôturé.");
    m.reopenedAt = ctx.now;
    m.reopenReason = input.reason.trim();
    const before = prevMonth(input.month);
    const stillClosed = (d.monthClosings ?? []).filter((x) => !x.reopenedAt && x.month <= before).map((x) => x.month).sort();
    d.settings.lockedUntil = stillClosed.length ? monthEnd(stillClosed.at(-1)!) : undefined;
    audit(d, ctx, { module: "Finances", action: "Réouverture du mois", target: input.month, reason: input.reason });
    return { message: "Mois rouvert : pensez à le clôturer de nouveau après correction." };
  });
