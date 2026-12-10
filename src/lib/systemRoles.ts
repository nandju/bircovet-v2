/**
 * Rôles de clinique de Cliva (associé, gérant, vétérinaire consultant, comptabilité, assistant comptable,
 * consultant technicien, stagiaire) : opération SYSTÈME idempotente, SANS numéro de schéma.
 *
 * Ces rôles ne sont plus une migration numérotée (leur numéro entrait en collision avec ceux du client). Ils sont
 * matérialisés dans la matrice enregistrée (`settings.permissions`) avec leurs droits PAR DÉFAUT, au chargement
 * (serveur : « systeme.roles », comme « systeme.comptes-par-defaut » ; navigateur : au chargement de l'état).
 *
 * Règles :
 * - n'ajoute QUE ce qui manque : un rôle déjà présent dans la matrice n'est jamais touché, quel que soit le réglage du DG ;
 * - ne modifie aucune autre donnée ; rejouer ne change rien (l'idempotence est dans l'état) ;
 * - aucun profil de démonstration n'est créé.
 *
 * Historique : cette opération a porté les numéros v24, v30 puis v37 ; la production contient donc des états marqués
 * « 24 » (« v23 + nos rôles »), « 30 » (« v29 + nos rôles ») et « 37 » (« v36 + nos rôles »), repris par migrateDb.
 */
import { defaultLetters, MODULE_LABELS, type ModuleId } from "./permissions";
import type { DemoDB, RoleId } from "./types";

/** Rôles de clinique ajoutés par l'opération système. */
export const SYSTEM_ROLES: RoleId[] = [
  "associe",
  "gerant",
  "vet_consultant",
  "comptabilite",
  "assistant_comptable",
  "consultant_tech",
  "stagiaire",
];

/** Rôles de la liste absents de la matrice enregistrée (ce que l'opération système ajouterait). */
export function missingSystemRoles(db: DemoDB): RoleId[] {
  const perms = db.settings?.permissions ?? {};
  return SYSTEM_ROLES.filter((r) => !(r in perms));
}

/** Ajoute les rôles manquants avec leurs droits par défaut ; ne modifie jamais un rôle déjà présent. */
export function applySystemRoles(db: DemoDB): DemoDB {
  const missing = missingSystemRoles(db);
  if (!missing.length) return db;
  const patched: NonNullable<DemoDB["settings"]["permissions"]> = { ...(db.settings?.permissions ?? {}) };
  for (const role of missing) {
    patched[role] = Object.fromEntries((Object.keys(MODULE_LABELS) as ModuleId[]).map((m) => [m, defaultLetters(role, m)]));
  }
  return { ...db, settings: { ...db.settings, permissions: patched } };
}

/**
 * Un état « v24 », « v30 » ou « v37 » marqué par notre ancienne numérotation contient l'un de nos rôles dans sa matrice.
 * (Détection fiable : « stagiaire » et ses semblables n'existent dans aucun état du client.)
 */
export function hasSystemRoles(d: DemoDB): boolean {
  const perms = d.settings?.permissions;
  return !!perms && SYSTEM_ROLES.some((r) => r in perms);
}
