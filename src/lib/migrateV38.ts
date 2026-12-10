/**
 * Schéma v38 : droit « Chiffres » (lettre f) et sous-rôles.
 * Toutes les bases : les droits déjà modifiés par le DG gardent l'accès aux chiffres là où le rôle les voyait par défaut
 * (rien ne change pour les équipes en place) ; la liste des sous-rôles part vide.
 * Démonstration : un sous-rôle d'exemple « Assistant pharmacie » (entrée en stock et devis, sans les chiffres), sans membre.
 */
import { defaultLetters, FIGURE_MODULES, sortLetters, type ModuleId } from "./permissions";
import type { DemoDB, RoleId } from "./types";

export function migrateToV38(db: DemoDB, now: string, demo = false): DemoDB {
  const perms: NonNullable<DemoDB["settings"]["permissions"]> = {};
  for (const [role, mods] of Object.entries(db.settings.permissions ?? {})) {
    const next: Record<string, string> = {};
    for (const [m, raw] of Object.entries(mods ?? {})) {
      const l = raw ?? "";
      const keepFigures = FIGURE_MODULES[m as ModuleId] && l.includes("r") && !l.includes("f") && defaultLetters(role as RoleId, m as ModuleId).includes("f");
      next[m] = keepFigures ? sortLetters(`${l}f`) : l;
    }
    perms[role as RoleId] = next;
  }
  const subRoles = db.settings.subRoles ?? [];
  if (demo && !subRoles.length) {
    const dg = db.users.find((u) => u.roleId === "dg");
    subRoles.push({ id: "sr-pharmacie", parent: "assistant", label: "Assistant pharmacie", description: "Exemple : entre le stock et prépare les achats, sans voir les chiffres du cabinet (ventes, coûts, marges, valeur du stock).", createdAt: now, createdById: dg?.id ?? "" });
    // Un sous-rôle ne dépasse jamais son rôle de base (assistant : pas de facturation) : exemple limité à ses droits.
    perms["sr-pharmacie"] = { stock: "rcu", achats: "rc", dashboard: "r" };
  }
  return { ...db, schemaVersion: 38, settings: { ...db.settings, permissions: perms, subRoles } };
}
