/**
 * Chaîne de migration des états enregistrés — MODULE PARTAGÉ entre le
 * navigateur (upgrade() du mode démo localStorage/IndexedDB) et le serveur,
 * qui applique ces mêmes fonctions quand il charge un état écrit par une
 * version plus ancienne (transaction + snapshot « avant migration », cf.
 * apps/api/src/state/schema-migration.service.ts).
 *
 * Chaque migration est idempotente et ne détruit aucune donnée : elle ajoute
 * ou complète des structures, puis avance db.schemaVersion.
 *
 * `demo` : les migrations du client v24→v36 ajoutent du contenu fictif
 * (produits du comparateur, organigramme et process d'exemple, événements
 * d'agenda, reconditionnement, caisse de dépenses, injectables réglés…).
 * - demo=true  : navigateur en mode démonstration (comportement du client) ;
 * - demo=false : état RÉEL (serveur, production, emptyState) — seule la
 *   STRUCTURE est appliquée : nouvelles collections vides, champs et compteurs
 *   par défaut, montée de version, sans aucun contenu fictif.
 *   Exception v35 (à la demande du client) : les conseils d'exemple manquants
 *   (par titre, marqués « exemple à relire ») et les matières premières de
 *   référence sont ajoutés à toutes les bases, réelles comprises.
 */
import { migrateToV6 } from "./followup";
import { migrateToV7 } from "./rural";
import { migrateToV8 } from "./pharma/state";
import { migrateToV9 } from "./clientActivity";
import { migrateToV10 } from "./announcements";
import { migrateToV11 } from "./migrateV11";
import { migrateToV12 } from "./migrateV12";
import { migrateToV13 } from "./migrateV13";
import { migrateToV14 } from "./migrateV14";
import { migrateToV15 } from "./migrateV15";
import { migrateToV16 } from "./migrateV16";
import { migrateToV17 } from "./migrateV17";
import { migrateToV18 } from "./migrateV18";
import { migrateToV19 } from "./migrateV19";
import { migrateToV20 } from "./migrateV20";
import { migrateToV21 } from "./migrateV21";
import { migrateToV22 } from "./migrateV22";
import { migrateToV23 } from "./migrateV23";
import { migrateToV24 } from "./migrateV24";
import { migrateToV25 } from "./migrateV25";
import { migrateToV26 } from "./migrateV26";
import { migrateToV27 } from "./migrateV27";
import { migrateToV28 } from "./migrateV28";
import { migrateToV29 } from "./migrateV29";
import { migrateToV30 } from "./migrateV30";
import { migrateToV31 } from "./migrateV31";
import { migrateToV32 } from "./migrateV32";
import { migrateToV33 } from "./migrateV33";
import { migrateToV34 } from "./migrateV34";
import { migrateToV35 } from "./migrateV35";
import { migrateToV36 } from "./migrateV36";
import { migrateToV37, V37_NEW_ROLES } from "./migrateV37";
import { isoLocal } from "./format";
import type { DemoDB } from "./types";

/**
 * La migration des rôles portait le numéro v24 puis v30 dans notre numérotation
 * interne, avant que le client n'utilise v24→v36 pour son propre schéma : la
 * production contient des états marqués « 24 » (« v23 + nos rôles ») et « 30 »
 * (« v29 + nos rôles »). Détection fiable : l'un des nouveaux rôles (ex.
 * « stagiaire ») figure dans la matrice enregistrée.
 */
export function isLegacyRolesState(d: DemoDB): boolean {
  const perms = d.settings?.permissions;
  return !!perms && V37_NEW_ROLES.some((r) => r in perms);
}

/**
 * Un état « 30 » marqué par notre ancienne numérotation est en réalité
 * « v29 + nos rôles » : il a nos rôles mais PAS les collections de la v30 du
 * client (tarifs/forfaits, toujours matérialisées par migrateToV30).
 */
function isLegacyRoles30(d: DemoDB): boolean {
  return d.schemaVersion === 30 && isLegacyRolesState(d) && d.tariffs === undefined && d.carePackages === undefined;
}

/** Met à niveau une base enregistrée par une version précédente sans perdre les données saisies. */
export function migrateDb(d: DemoDB, now: Date = new Date(), demo = false): DemoDB {
  const isoMin = isoLocal(now);
  const isoSec = `${isoMin}:${String(now.getSeconds()).padStart(2, "0")}`;
  const day = isoMin.slice(0, 10);
  let x = d;
  // États marqués par notre ancienne numérotation des rôles → repartir de la
  // version client réelle correspondante (« v24 rôles » = v23, « v30 rôles » = v29).
  if (x.schemaVersion === 24 && isLegacyRolesState(x)) x = { ...x, schemaVersion: 23 };
  if (isLegacyRoles30(x)) x = { ...x, schemaVersion: 29 };
  if (x.schemaVersion === 5) x = migrateToV6(x, day);
  if (x.schemaVersion === 6) x = migrateToV7(x, isoSec);
  if (x.schemaVersion === 7) x = migrateToV8(x);
  if (x.schemaVersion === 8) x = migrateToV9(x, day);
  if (x.schemaVersion === 9) x = migrateToV10(x, day);
  if (x.schemaVersion === 10) x = migrateToV11(x, isoMin);
  if (x.schemaVersion === 11) x = migrateToV12(x, isoMin);
  if (x.schemaVersion === 12) x = migrateToV13(x, isoMin);
  if (x.schemaVersion === 13) x = migrateToV14(x, isoMin);
  if (x.schemaVersion === 14) x = migrateToV15(x, isoMin);
  if (x.schemaVersion === 15) x = migrateToV16(x, isoMin);
  if (x.schemaVersion === 16) x = migrateToV17(x, isoMin);
  if (x.schemaVersion === 17) x = migrateToV18(x, isoMin);
  if (x.schemaVersion === 18) x = migrateToV19(x, isoMin);
  if (x.schemaVersion === 19) x = migrateToV20(x, isoMin);
  if (x.schemaVersion === 20) x = migrateToV21(x, isoMin);
  if (x.schemaVersion === 21) x = migrateToV22(x);
  if (x.schemaVersion === 22) x = migrateToV23(x);
  if (x.schemaVersion === 23) x = migrateToV24(x, demo);
  if (x.schemaVersion === 24) x = migrateToV25(x, isoMin, demo);
  if (x.schemaVersion === 25) x = migrateToV26(x, isoMin, demo);
  if (x.schemaVersion === 26) x = migrateToV27(x, isoMin, demo);
  if (x.schemaVersion === 27) x = migrateToV28(x, isoMin, demo);
  if (x.schemaVersion === 28) x = migrateToV29(x, isoMin, demo);
  if (x.schemaVersion === 29) x = migrateToV30(x, isoMin, demo);
  if (x.schemaVersion === 30) x = migrateToV31(x, isoMin, demo);
  if (x.schemaVersion === 31) x = migrateToV32(x, isoMin, demo);
  if (x.schemaVersion === 32) x = migrateToV33(x, isoMin, demo);
  if (x.schemaVersion === 33) x = migrateToV34(x, isoMin, demo);
  if (x.schemaVersion === 34) x = migrateToV35(x, isoMin, demo);
  if (x.schemaVersion === 35) x = migrateToV36(x, isoMin, demo);
  if (x.schemaVersion === 36) x = migrateToV37(x);
  return x;
}
