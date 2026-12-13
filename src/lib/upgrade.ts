/**
 * Ouverture et mise à niveau d'une base enregistrée (navigateur ou serveur) : mêmes règles partout.
 * Aucune dépendance au navigateur : le serveur d'opérations l'utilise aussi.
 */
import { migrateToV6 } from "./followup";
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
import { migrateToV7 } from "./rural";
import { isoLocal } from "./format";
import { SCHEMA_VERSION } from "./seed";
import type { DemoDB } from "./types";

const nowLocal = () => {
  const d = new Date();
  return `${isoLocal(d)}:${String(d.getSeconds()).padStart(2, "0")}`;
};

export function isValidDb(x: unknown): x is DemoDB {
  if (!x || typeof x !== "object") return false;
  const d = x as Partial<DemoDB>;
  return (d.schemaVersion === SCHEMA_VERSION || d.schemaVersion === 5 || d.schemaVersion === 6 || d.schemaVersion === 7 || d.schemaVersion === 8 || d.schemaVersion === 9 || d.schemaVersion === 10 || d.schemaVersion === 11 || d.schemaVersion === 12 || d.schemaVersion === 13 || d.schemaVersion === 14 || d.schemaVersion === 15 || d.schemaVersion === 16 || d.schemaVersion === 17 || d.schemaVersion === 18 || d.schemaVersion === 19 || d.schemaVersion === 20 || d.schemaVersion === 21 || d.schemaVersion === 22 || d.schemaVersion === 23 || d.schemaVersion === 24 || d.schemaVersion === 25 || d.schemaVersion === 26 || d.schemaVersion === 27 || d.schemaVersion === 28 || d.schemaVersion === 29 || d.schemaVersion === 30 || d.schemaVersion === 31 || d.schemaVersion === 32 || d.schemaVersion === 33 || d.schemaVersion === 34 || d.schemaVersion === 35 || d.schemaVersion === 36 || d.schemaVersion === 37 || d.schemaVersion === 38 || d.schemaVersion === 39 || d.schemaVersion === 40 || d.schemaVersion === 41 || d.schemaVersion === 42 || d.schemaVersion === 43 || d.schemaVersion === 44) && Array.isArray(d.clients) && Array.isArray(d.users) && Array.isArray(d.invoices) && !!d.settings && !!d.counters;
}

/** Met à niveau une base enregistrée par une version précédente sans perdre les données saisies. */
export function upgrade(d: DemoDB): DemoDB {
  let x = d;
  if (x.schemaVersion === 5) x = migrateToV6(x, nowLocal().slice(0, 10));
  if (x.schemaVersion === 6) x = migrateToV7(x, nowLocal());
  if (x.schemaVersion === 7) x = migrateToV8(x);
  if (x.schemaVersion === 8) x = migrateToV9(x, nowLocal().slice(0, 10));
  if (x.schemaVersion === 9) x = migrateToV10(x, nowLocal().slice(0, 10));
  if (x.schemaVersion === 10) x = migrateToV11(x, isoLocal());
  if (x.schemaVersion === 11) x = migrateToV12(x, isoLocal());
  if (x.schemaVersion === 12) x = migrateToV13(x, isoLocal());
  if (x.schemaVersion === 13) x = migrateToV14(x, isoLocal());
  if (x.schemaVersion === 14) x = migrateToV15(x, isoLocal());
  if (x.schemaVersion === 15) x = migrateToV16(x, isoLocal());
  if (x.schemaVersion === 16) x = migrateToV17(x, isoLocal());
  if (x.schemaVersion === 17) x = migrateToV18(x, isoLocal());
  if (x.schemaVersion === 18) x = migrateToV19(x, isoLocal());
  if (x.schemaVersion === 19) x = migrateToV20(x, isoLocal());
  if (x.schemaVersion === 20) x = migrateToV21(x, isoLocal());
  if (x.schemaVersion === 21) x = migrateToV22(x);
  if (x.schemaVersion === 22) x = migrateToV23(x);
  if (x.schemaVersion === 23) x = migrateToV24(x);
  if (x.schemaVersion === 24) x = migrateToV25(x, isoLocal());
  if (x.schemaVersion === 25) x = migrateToV26(x, isoLocal());
  if (x.schemaVersion === 26) x = migrateToV27(x, isoLocal());
  if (x.schemaVersion === 27) x = migrateToV28(x, isoLocal());
  if (x.schemaVersion === 28) x = migrateToV29(x, isoLocal());
  if (x.schemaVersion === 29) x = migrateToV30(x, isoLocal());
  if (x.schemaVersion === 30) x = migrateToV31(x, isoLocal());
  if (x.schemaVersion === 31) x = migrateToV32(x, isoLocal());
  if (x.schemaVersion === 32) x = migrateToV33(x, isoLocal());
  if (x.schemaVersion === 33) x = migrateToV34(x, isoLocal());
  if (x.schemaVersion === 34) x = migrateToV35(x, isoLocal());
  if (x.schemaVersion === 35) x = migrateToV36(x, isoLocal());
  if (x.schemaVersion === 36) x = migrateToV37(x, isoLocal());
  if (x.schemaVersion === 37) x = migrateToV38(x, isoLocal());
  if (x.schemaVersion === 38) x = migrateToV39(x, isoLocal());
  if (x.schemaVersion === 39) x = migrateToV40(x, isoLocal());
  if (x.schemaVersion === 40) x = migrateToV41(x, isoLocal());
  if (x.schemaVersion === 41) x = migrateToV42(x, isoLocal());
  if (x.schemaVersion === 42) x = migrateToV43(x, isoLocal());
  if (x.schemaVersion === 43) x = migrateToV44(x, isoLocal());
  if (x.schemaVersion === 44) x = migrateToV45(x, isoLocal());
  return x;
}

