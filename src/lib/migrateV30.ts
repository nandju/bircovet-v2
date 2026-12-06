/**
 * Schéma v30 : tarifs des actes (prix, prix plancher de négociation, variantes par espèce et poids)
 * et forfaits (avant / pendant / après) pour les devis rapides.
 * Base existante : listes vides (le DG saisit ses tarifs ou charge les exemples). Démonstration : exemples chargés.
 */
import { addTariffExamples } from "./tariffExamples";
import type { DemoDB } from "./types";

export function migrateToV30(db: DemoDB, _now: string, demo = false): DemoDB {
  const d: DemoDB = { ...db, schemaVersion: 30, tariffs: db.tariffs ?? [], carePackages: db.carePackages ?? [], counters: { ...db.counters } };
  if (demo) {
    d.tariffs = [...d.tariffs!];
    d.carePackages = [...d.carePackages!];
    addTariffExamples(d);
  }
  return d;
}
