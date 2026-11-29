/**
 * Schéma v30 : 12 rôles de clinique (+ confrère référent). Les identifiants de
 * rôles existants sont conservés (seuls les libellés changent, dans le code) ;
 * les nouveaux rôles sont ceux de la version commerciale : associé, gérant,
 * vétérinaire consultant, comptabilité, assistant comptable, consultant
 * technicien et stagiaire — la matrice par défaut vit dans permissions.ts.
 *
 * Les nouveaux rôles sont matérialisés dans la matrice enregistrée avec leurs
 * droits PAR DÉFAUT : si la clinique avait une matrice personnalisée (réglages
 * du DG), ses entrées sont conservées à l'identique ; sinon l'objet est créé
 * avec les seuls nouveaux rôles (les anciens gardent les défauts du code).
 * Aucune autre donnée n'est modifiée et aucun profil de démonstration n'est
 * ajouté : les états de production n'en contiennent pas.
 *
 * Note historique : cette migration portait le numéro v24 avant l'arrivée du
 * schéma v29 du client ; la production contient donc des états « v24 rôles »
 * détectés et repris comme des v23 par migrateDb (migrations.ts).
 */
import { defaultLetters, MODULE_LABELS, type ModuleId } from "./permissions";
import type { DemoDB, RoleId } from "./types";

/** Rôles de clinique ajoutés par la migration des rôles. */
export const V30_NEW_ROLES: RoleId[] = [
  "associe",
  "gerant",
  "vet_consultant",
  "comptabilite",
  "assistant_comptable",
  "consultant_tech",
  "stagiaire",
];

export function migrateToV30(db: DemoDB): DemoDB {
  const patched: NonNullable<DemoDB["settings"]["permissions"]> = { ...(db.settings?.permissions ?? {}) };
  for (const role of V30_NEW_ROLES) {
    patched[role] ??= Object.fromEntries((Object.keys(MODULE_LABELS) as ModuleId[]).map((m) => [m, defaultLetters(role, m)]));
  }
  return { ...db, schemaVersion: 30, settings: { ...db.settings, permissions: patched } };
}
