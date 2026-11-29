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
