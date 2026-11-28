/**
 * Chaîne de migration des états enregistrés — MODULE PARTAGÉ entre le
 * navigateur (upgrade() du mode démo localStorage) et le serveur, qui applique
 * ces mêmes fonctions quand il charge un état écrit par une version plus
 * ancienne (transaction + snapshot « avant migration », cf.
 * apps/api/src/state/schema-migration.service.ts).
 *
 * Chaque migration est idempotente et ne détruit aucune donnée : elle ajoute
 * ou complète des structures, puis avance db.schemaVersion.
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
import { isoLocal } from "./format";
import type { DemoDB } from "./types";

/** Met à niveau une base enregistrée par une version précédente sans perdre les données saisies. */
export function migrateDb(d: DemoDB, now: Date = new Date()): DemoDB {
  const isoMin = isoLocal(now);
  const isoSec = `${isoMin}:${String(now.getSeconds()).padStart(2, "0")}`;
  const day = isoMin.slice(0, 10);
  let x = d;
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
  if (x.schemaVersion === 23) x = migrateToV24(x);
  return x;
}
