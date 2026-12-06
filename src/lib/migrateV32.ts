/**
 * Schéma v32 : produits et coûts dans les programmes de prophylaxie (champ facultatif `products` des actions).
 * Base existante : rien à transformer. Démonstration : les programmes « Poulets de chair » et « Chiot » reçoivent
 * leurs produits de la pharmacie, avec des équivalents en cas de rupture.
 */
import { uid } from "./format";
import type { DemoDB, ProphyProduct, ProphylaxisProgram } from "./types";

export function migrateToV32(db: DemoDB, _now: string, demo = false): DemoDB {
  const d: DemoDB = { ...db, schemaVersion: 32 };
  if (!demo) return d;
  const byName = (re: RegExp) => d.products.find((p) => p.status === "actif" && re.test(p.name));
  const line = (re: RegExp, x: Omit<ProphyProduct, "id" | "name" | "productId">): ProphyProduct | null => {
    const p = byName(re);
    return p ? { id: uid("ppr"), productId: p.id, name: p.name, unit: p.saleUnit, ...x } : null;
  };
  const vitC = /Vitamine C/i;
  const ad3e = /AD3E/i;
  const plan: Record<string, Record<string, (ProphyProduct | null)[]>> = {
    "pgm-chair": {
      "Anti-stress à l'arrivée": [line(vitC, { role: "principal", basis: "pour_n", qty: 1, per: 2000 }), line(ad3e, { role: "equivalent", basis: "pour_n", qty: 1, per: 2000 })],
      "Newcastle + bronchite infectieuse": [line(/Newcastle/i, { role: "principal", basis: "pour_n", qty: 1, per: 1000 }), { id: uid("ppr"), name: "Vaccin Newcastle + bronchite d'un autre fabricant (1 000 doses)", role: "equivalent", basis: "pour_n", qty: 1, per: 1000, unit: "Flacon", unitPrice: 14000 }],
      "Gumboro (1re prise)": [line(/Gumboro/i, { role: "principal", basis: "pour_n", qty: 1, per: 1000 })],
      "Gumboro (rappel)": [line(/Gumboro/i, { role: "principal", basis: "pour_n", qty: 1, per: 1000 })],
      "Newcastle (rappel)": [line(/Newcastle/i, { role: "principal", basis: "pour_n", qty: 1, per: 1000 })],
      Vitamines: [line(ad3e, { role: "principal", basis: "pour_n", qty: 1, per: 1000 }), line(vitC, { role: "equivalent", basis: "pour_n", qty: 1, per: 1000 })],
    },
    "pgm-chiot": {
      "Déparasitage (2 semaines)": [line(/Vermifuge/i, { role: "principal", basis: "par_sujet", qty: 1 })],
      "Déparasitage (4 semaines)": [line(/Vermifuge/i, { role: "principal", basis: "par_sujet", qty: 1 })],
      "Déparasitage (6 semaines)": [line(/Vermifuge/i, { role: "principal", basis: "par_sujet", qty: 1 })],
      "Déparasitage (4 mois)": [line(/Vermifuge/i, { role: "principal", basis: "par_sujet", qty: 1 })],
      "CHPPi (1re injection)": [line(/CHPPiL/i, { role: "principal", basis: "par_sujet", qty: 1 })],
      "CHPPiL (rappel)": [line(/CHPPiL/i, { role: "principal", basis: "par_sujet", qty: 1 })],
      Rage: [line(/Vaccin rage/i, { role: "principal", basis: "par_sujet", qty: 1 })],
      "Rappel annuel CHPPiL + rage": [line(/CHPPiL/i, { role: "principal", basis: "par_sujet", qty: 1 }), line(/Vaccin rage/i, { role: "principal", basis: "par_sujet", qty: 1 })],
    },
  };
  d.prophylaxisPrograms = (d.prophylaxisPrograms ?? []).map((pg): ProphylaxisProgram => {
    const m = plan[pg.id];
    if (!m || pg.steps.some((s) => s.products?.length)) return pg;
    return { ...pg, steps: pg.steps.map((s) => (m[s.label] ? { ...s, products: m[s.label]!.filter((x): x is ProphyProduct => !!x) } : s)) };
  });
  return d;
}
