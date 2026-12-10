/**
 * Schéma v37 : suppressions tracées (corbeille), accueil personnalisé, posologies par espèce et rayons multiples.
 * Toutes les bases : l'ancien « dosage structuré » d'un article devient une posologie par espèce
 * (calculateur de dose), la corbeille et les dispositions d'accueil partent vides.
 * Démonstration : deux produits ont une posologie par espèce, dont un antiparasitaire rangé chez les canins et les félins.
 */
import { legacyDoses } from "./pharma/productPosology";
import type { DemoDB } from "./types";

export function migrateToV37(db: DemoDB, _now: string, demo = false): DemoDB {
  void _now;
  const products = db.products.map((p) => {
    if (p.speciesDoses?.length) return p;
    const doses = legacyDoses(p);
    return doses.length ? { ...p, speciesDoses: doses } : p;
  });
  if (demo) {
    const apr = products.find((p) => p.category === "antiparasitaire" && !p.speciesDoses?.length && !p.humanUse);
    if (apr) Object.assign(apr, { shelf: apr.shelf ?? "apr-chien", shelves: ["apr-chat"], speciesDoses: [{ species: "ch", min: 0.1, unit: "mL/kg", route: "spot-on", frequency: "toutes les 4 semaines", note: "exemple de démonstration" }, { species: "ca", min: 0.1, unit: "mL/kg", route: "spot-on", frequency: "toutes les 4 semaines", note: "exemple de démonstration" }] });
  }
  return { ...db, schemaVersion: 37, products, trash: db.trash ?? [], dashboardPrefs: db.dashboardPrefs ?? [] };
}
