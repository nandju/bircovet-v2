/** Journées ajoutées par la clinique au calendrier (journées mondiales ou nationales, campagnes, événements). */
import { uid } from "../format";
import type { ClinicDay } from "../types";
import { audit, fail, must, produce, requireRole, type Service } from "./core";

export type ClinicDayInput = Omit<ClinicDay, "id" | "createdById" | "createdAt"> & { id?: string };

export const saveClinicDay: Service<ClinicDayInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "accueil", "gerant", "associe"], "journées");
    if (!input.title.trim()) fail("Donnez un nom à la journée.");
    if (input.recurrence === "annuelle" && !/^\d{2}-\d{2}$/.test(input.md ?? "")) fail("Choisissez le jour et le mois.");
    if (input.recurrence === "unique" && !/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "")) fail("Choisissez la date.");
    if (input.recurrence === "regle" && !(input.nth && input.weekday != null && input.month)) fail("Choisissez la règle (ex. 2e samedi de mai).");
    if (input.days != null && !(input.days >= 1 && input.days <= 31)) fail("Durée entre 1 et 31 jours.");
    if (input.remindDays != null && !(input.remindDays >= 0 && input.remindDays <= 120)) fail("Rappel entre 0 et 120 jours avant.");
    const list = (d.clinicDays = d.clinicDays ?? []);
    const clean = { ...input, title: input.title.trim(), idea: input.idea?.trim() || undefined };
    if (input.id) {
      const c = must(list.find((x) => x.id === input.id), "Journée introuvable.");
      Object.assign(c, clean, { id: c.id });
      return { message: "Journée enregistrée.", data: c.id };
    }
    const id = uid("jour");
    list.push({ ...clean, id, createdById: ctx.user.id, createdAt: ctx.now });
    audit(d, ctx, { module: "Agenda", action: "Journée ajoutée", target: clean.title });
    return { message: `« ${clean.title} » ajoutée au calendrier${clean.recurrence === "unique" ? "" : ", chaque année"}.`, data: id };
  });

export const deleteClinicDay: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "accueil", "gerant", "associe"], "journées");
    const c = must((d.clinicDays ?? []).find((x) => x.id === id), "Journée introuvable.");
    d.clinicDays = (d.clinicDays ?? []).filter((x) => x.id !== id);
    audit(d, ctx, { module: "Agenda", action: "Journée retirée", target: c.title });
    return { message: "Journée retirée du calendrier." };
  });
