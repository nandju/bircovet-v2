/**
 * Garde des opérations : qui peut lancer quelle opération, d'après la matrice
 * des droits (et les réglages du DG). Les écrans masquent déjà ce qui n'est pas
 * permis ; le serveur applique CETTE garde avant d'exécuter quoi que ce soit,
 * avec le rôle du compte connecté. Les règles fines (ex. « seul le DG valide »)
 * restent dans les services eux-mêmes (requireRole).
 *
 * Adaptateur du guard.ts du client sur NOTRE registre : les droits de chaque
 * opération viennent d'OPERATIONS (module/action, droits alternatifs `or`,
 * garde « écriture sur l'un des modules » `writeOn`, règle équipe `teamOnly`).
 * Accepte les noms « domaine.action » (référence) et « fichier.fonction »
 * (compatibilité du code serveur du client).
 */
import { can, hasDuty, type ModuleId, type PermAction } from "../permissions";
import { OPERATIONS, SERVICE_FILES, serviceByName, type OperationDef } from "./registry";
import type { DemoDB, RoleId, Settings } from "../types";

const WRITE: PermAction[] = ["create", "update", "validate", "admin"];

/** Définition d'opération pour un nom « domaine.action » ou « fichier.fonction ». */
function defOf(name: string): OperationDef | null {
  if (OPERATIONS[name]) return OPERATIONS[name];
  const fn = serviceByName(name);
  if (!fn) return null;
  for (const def of Object.values(OPERATIONS)) if (def.fn === fn) return def;
  return null;
}



/** Message de refus, ou null si l'opération est permise à ce rôle. */
export function guardOperation(roleId: RoleId, name: string, db?: DemoDB, userId?: string): string | null {
  const def = defOf(name);
  if (!def) return "Opération non répertoriée : refusée par précaution.";
  if (def.duty && db && userId && hasDuty(db, { id: userId, roleId }, def.duty)) return null;
  if (def.teamOnly)
    return roleId === "confrere" || roleId === "editeur"
      ? "Votre profil ne peut pas modifier les données de la clinique."
      : null;
  const pairs: [ModuleId, PermAction][] = def.writeOn
    ? def.writeOn.flatMap((m) => WRITE.map((a) => [m, a] as [ModuleId, PermAction]))
    : [[def.module, def.action] as [ModuleId, PermAction], ...(def.or ?? [])];
  return pairs.some(([m, a]) => can(roleId, m, a)) ? null : name.includes("recordPayment") || name.includes("recordSplitPayment") || def.module === "encaissement" ? "Encaissement non autorisé." : "Action non autorisée pour votre profil.";
}

/** Chaque fichier de services est couvert par le registre (la garde suit OPERATIONS). */
export const GUARDED_FILES = SERVICE_FILES;

/** Opérations permises pendant la maintenance (lire ses notifications, se déconnecter proprement). */
const DURING_MAINTENANCE = new Set(["notificationsService.markNotificationRead", "notificationsService.markNotificationsRead", "healthService.setMaintenance"]);

/** Refus pendant le mode maintenance : seul le DG enregistre (pour corriger) ; null si permis. */
export function maintenanceRefusal(settings: Pick<Settings, "maintenance"> | undefined, roleId: RoleId, name: string | undefined): string | null {
  const m = settings?.maintenance;
  if (!m?.active || roleId === "dg" || (name && DURING_MAINTENANCE.has(name))) return null;
  return `Cliva est en maintenance${m.until ? ` jusqu'à ${m.until}` : ""} : ${m.message || "les enregistrements sont suspendus"}. Vous pouvez consulter, mais rien n'est enregistré pour l'instant.`;
}
