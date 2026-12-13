/**
 * Santé de l'application : couper temporairement un module défaillant, puis le rétablir.
 * Un module coupé disparaît du menu et affiche un message ; les autres modules et les données ne sont pas touchés.
 */
import { MODULE_LABELS, type ModuleId } from "../permissions";
import type { DemoDB } from "../types";
import { audit, fail, notify, produce, requireRole, type Service } from "./core";

/** Modules qu'on ne peut pas couper : sans eux on ne pourrait plus rien rétablir. */
export const ALWAYS_ON: ModuleId[] = ["dashboard", "admin", "plateforme"];

export const disabledModule = (db: DemoDB, m: string | null | undefined) => (m ? (db.settings.disabledModules ?? []).find((x) => x.module === m) : undefined);

export const setModuleDisabled: Service<{ module: ModuleId; disabled: boolean; reason?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "coupure d'un module");
    if (!MODULE_LABELS[input.module]) fail("Module inconnu.");
    if (input.disabled && ALWAYS_ON.includes(input.module)) fail(`« ${MODULE_LABELS[input.module]} » ne peut pas être coupé.`);
    const list = (d.settings.disabledModules ?? []).filter((x) => x.module !== input.module);
    if (input.disabled) list.push({ module: input.module, reason: input.reason?.trim() || "Problème signalé, correction en cours", at: ctx.now, byId: ctx.user.id });
    d.settings.disabledModules = list;
    audit(d, ctx, { module: "Administration", action: input.disabled ? "Module coupé" : "Module rétabli", target: MODULE_LABELS[input.module], reason: input.reason });
    notify(d, ctx, { title: input.disabled ? `Module coupé : ${MODULE_LABELS[input.module]}` : `Module rétabli : ${MODULE_LABELS[input.module]}`, body: input.disabled ? `${input.reason?.trim() || "Problème signalé"}. Les autres modules fonctionnent normalement.` : "Le module est de nouveau disponible.", level: input.disabled ? "alerte" : "succes", toRoles: ["dg", "vet", "assistant", "accueil", "comptable"] });
    return { message: input.disabled ? `« ${MODULE_LABELS[input.module]} » est coupé pour tous les utilisateurs.` : `« ${MODULE_LABELS[input.module]} » est rétabli.` };
  });

/** Mode maintenance de toute l'application, par le DG : consultation seule, ou accès réservé au DG. */
export const setMaintenance: Service<{ active: boolean; mode?: "lecture" | "fermee"; message?: string; until?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "mode maintenance");
    if (input.active) {
      const mode = input.mode === "fermee" ? "fermee" : "lecture";
      d.settings.maintenance = { active: true, mode, message: input.message?.trim() || "Mise à jour en cours", until: input.until?.trim() || undefined, at: ctx.now, byId: ctx.user.id };
    } else if (d.settings.maintenance) d.settings.maintenance = { ...d.settings.maintenance, active: false };
    audit(d, ctx, { module: "Administration", action: input.active ? "Maintenance activée" : "Maintenance terminée", target: "Cliva", reason: input.message });
    notify(d, ctx, { title: input.active ? "Cliva en maintenance" : "Maintenance terminée", body: input.active ? `${input.message?.trim() || "Mise à jour en cours"}${input.until ? ` — jusqu'à ${input.until}` : ""}. ${input.mode === "fermee" ? "Accès suspendu." : "Consultation possible, enregistrements suspendus."}` : "Vous pouvez de nouveau enregistrer.", level: input.active ? "alerte" : "succes", toRoles: ["dg", "vet", "vet_consultant", "assistant", "accueil", "comptable", "comptabilite", "gerant", "associe"] });
    return { message: input.active ? "Mode maintenance activé : seul le DG peut enregistrer." : "Maintenance terminée : tout le monde peut de nouveau enregistrer." };
  });
