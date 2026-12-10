/**
 * Ouverture et mise à niveau d'une base enregistrée (navigateur ou serveur) : mêmes règles partout.
 * Aucune dépendance au navigateur : le serveur d'opérations l'utilise aussi.
 */
import { migrateDbWithRoles } from "./migrations";
import { SCHEMA_VERSION } from "./seed";
import type { DemoDB } from "./types";

export function isValidDb(x: unknown): x is DemoDB {
  if (!x || typeof x !== 'object') return false;
  const d = x as Partial<DemoDB>;
  return typeof d.schemaVersion === 'number' && d.schemaVersion >= 5 && d.schemaVersion <= SCHEMA_VERSION && Array.isArray(d.clients) && Array.isArray(d.users) && Array.isArray(d.invoices) && !!d.settings && !!d.counters;
}

/** Met à niveau une base enregistrée par une version précédente sans perdre les données saisies. */
export function upgrade(d: DemoDB): DemoDB {
  // Chaîne partagée : mêmes migrations que le serveur (migrateDb, mode réel).
  return migrateDbWithRoles(d);
}
