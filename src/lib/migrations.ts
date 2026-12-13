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
 * `demo` : les migrations du client v24→v42 ajoutent du contenu fictif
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
import { migrateToV37 } from "./migrateV37";
import { migrateToV38 } from "./migrateV38";
import { migrateToV39 } from "./migrateV39";
import { migrateToV40 } from "./migrateV40";
import { migrateToV41 } from "./migrateV41";
import { migrateToV42 } from "./migrateV42";
import { migrateToV43 } from "./migrateV43";
import { migrateToV44 } from "./migrateV44";
import { migrateToV45 } from "./migrateV45";
import { applySystemRoles, hasSystemRoles } from "./systemRoles";
import { isoLocal } from "./format";
import type { DemoDB } from "./types";

/**
 * Nos rôles de clinique (voir systemRoles.ts) ne sont plus une migration numérotée. Ils ont porté les numéros v24,
 * v30 puis v37 : la production contient des états marqués « 24 » (« v23 + nos rôles »), « 30 » (« v29 + nos rôles »)
 * et « 37 » (« v36 + nos rôles »). Détection fiable : l'un de nos rôles (ex. « stagiaire ») figure dans la matrice
 * enregistrée, ET les éléments de la version du client portant ce numéro sont absents.
 */
export const isLegacyRolesState = hasSystemRoles;

/** « 30 » à nous = nos rôles SANS les collections de la v30 du client (tarifs/forfaits, toujours matérialisés par migrateToV30). */
function isLegacyRoles30(d: DemoDB): boolean {
  return d.schemaVersion === 30 && hasSystemRoles(d) && d.tariffs === undefined && d.carePackages === undefined;
}

/**
 * « 37 » à nous = nos rôles SANS les éléments de la v37 du client : corbeille, dispositions d'accueil
 * (migrateToV37 les crée toujours, vides au minimum) et posologies par espèce.
 */
function isLegacyRoles37(d: DemoDB): boolean {
  return d.schemaVersion === 37 && hasSystemRoles(d) && d.trash === undefined && d.dashboardPrefs === undefined && !(d.products ?? []).some((p) => p.speciesDoses !== undefined);
}

/** Met à niveau une base enregistrée par une version précédente sans perdre les données saisies. */
export function migrateDb(d: DemoDB, now: Date = new Date(), demo = false): DemoDB {
  const isoMin = isoLocal(now);
  const isoSec = `${isoMin}:${String(now.getSeconds()).padStart(2, "0")}`;
  const day = isoMin.slice(0, 10);
  let x = d;
  // États marqués par notre ancienne numérotation des rôles → repartir de la version client réelle correspondante
  // (« v24 rôles » = v23, « v30 rôles » = v29, « v37 rôles » = v36). Les rôles eux-mêmes sont déjà dans la matrice.
  if (x.schemaVersion === 24 && hasSystemRoles(x)) x = { ...x, schemaVersion: 23 };
  if (isLegacyRoles30(x)) x = { ...x, schemaVersion: 29 };
  if (isLegacyRoles37(x)) x = { ...x, schemaVersion: 36 };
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
  if (x.schemaVersion === 36) x = migrateToV37(x, isoMin, demo);
  if (x.schemaVersion === 37) x = migrateToV38(x, isoMin, demo);
  if (x.schemaVersion === 38) x = migrateToV39(x, isoMin, demo);
  if (x.schemaVersion === 39) x = migrateToV40(x, isoMin, demo);
  if (x.schemaVersion === 40) x = migrateToV41(x, isoMin, demo);
  if (x.schemaVersion === 41) x = migrateToV42(x, isoMin, demo);
  if (x.schemaVersion === 42) x = migrateToV43(x, isoMin, demo);
  if (x.schemaVersion === 43) x = migrateToV44(x, isoMin, demo);
  if (x.schemaVersion === 44) x = migrateToV45(x, isoMin, demo);
  return x;
}

/**
 * Chaîne du client + opération système des rôles (idempotente, sans numéro) : pour les chargeurs qui n'ont pas
 * l'opération côté serveur (navigateur en mode démo, graine, import de sauvegarde). Le serveur, lui, applique
 * « systeme.roles » après migrateDb (copie préalable, transaction, ligne Operation).
 */
export function migrateDbWithRoles(d: DemoDB, now: Date = new Date(), demo = false): DemoDB {
  return applySystemRoles(migrateDb(d, now, demo));
}
