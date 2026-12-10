/** Charges fixes : échéancier (loyer, salaires, abonnements…), rappel à la direction et paiement en dépense. */
import { uid } from "../format";
import type { FixedCharge } from "../types";
import { audit, fail, must, produce, requireRole, type Service } from "./core";
import { createExpense } from "./financesService";

export type FixedChargeInput = Omit<FixedCharge, "id" | "createdAt" | "active"> & { id?: string; active?: boolean };

export const saveFixedCharge: Service<FixedChargeInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "comptable"], "échéancier des charges fixes");
    if (!input.label.trim()) fail("Libellé requis (ex. Loyer du cabinet).");
    if (!(input.amount > 0)) fail("Montant habituel requis.");
    if (!(input.dueDay >= 1 && input.dueDay <= 28)) fail("Jour d'échéance : entre 1 et 28.");
    if (!/^\d{4}-\d{2}$/.test(input.startMonth)) fail("Premier mois requis.");
    if (!(input.remindDays >= 0 && input.remindDays <= 30)) fail("Rappel : entre 0 et 30 jours avant.");
    const list = (d.fixedCharges ??= []);
    const clean = { label: input.label.trim(), category: input.category, amount: Math.round(input.amount), frequency: input.frequency, dueDay: Math.round(input.dueDay), startMonth: input.startMonth, remindDays: Math.round(input.remindDays), accountId: input.accountId || undefined, note: input.note?.trim() || undefined, active: input.active ?? true };
    if (input.id) {
      const c = must(list.find((x) => x.id === input.id), "Charge introuvable.");
      Object.assign(c, clean);
      audit(d, ctx, { module: "Finances", action: "Charge fixe modifiée", target: c.label });
      return { message: "Charge fixe mise à jour.", data: c.id };
    }
    const id = uid("fch");
    list.push({ id, ...clean, createdAt: ctx.now });
    audit(d, ctx, { module: "Finances", action: "Charge fixe ajoutée", target: clean.label, newValue: `${clean.amount} F` });
    return { message: `Charge fixe « ${clean.label} » ajoutée : la direction sera prévenue ${clean.remindDays} jour(s) avant chaque échéance.`, data: id };
  });

export const deleteFixedCharge: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "comptable"], "échéancier des charges fixes");
    const c = must((d.fixedCharges ?? []).find((x) => x.id === id), "Charge introuvable.");
    d.fixedCharges = (d.fixedCharges ?? []).filter((x) => x.id !== id);
    audit(d, ctx, { module: "Finances", action: "Charge fixe retirée", target: c.label });
    return { message: "Charge retirée de l'échéancier (les dépenses déjà payées restent)." };
  });

/** Payer une échéance : crée la dépense (charge fixe, période notée), avec le circuit de validation habituel. */
export const payFixedCharge: Service<{ id: string; period: string; amount: number; accountId: string; date: string }> = (db, ctx, input) => {
  const c = (db.fixedCharges ?? []).find((x) => x.id === input.id);
  if (!c) return { ok: false, error: "Charge introuvable." };
  const [y, m] = input.period.split("-");
  return createExpense(db, ctx, { accountId: input.accountId, category: c.category, label: `${c.label} — ${m}/${y}`, amount: input.amount, date: input.date, nature: "fixe", fixedChargeId: c.id, fixedPeriod: input.period });
};
