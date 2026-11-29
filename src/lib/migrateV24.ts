/**
 * Schéma v24 : comparateur de produits. Ajoute des produits fictifs qui partagent une molécule
 * avec ceux du catalogue (laboratoires, formes et prix différents) pour pouvoir comparer prix et marges,
 * et complète les indications et espèces des produits déjà liés à une molécule.
 */
import type { DemoDB, Product, StockLot, StockMovement } from "./types";

type Extra = Omit<Product, "status" | "alertThreshold" | "description" | "category"> & Partial<Pick<Product, "category" | "description" | "alertThreshold">> & { stockQty: number };

const EXTRA: Extra[] = [
  {
    id: "prd-25", code: "MED-009", name: "Amoxicilline démo 500 mg", form: "Comprimé", purchaseUnit: "Boîte de 10 plaquettes", stockUnit: "Plaquette", saleUnit: "Plaquette", conversion: 10,
    purchasePrice: 3000, salePrice: 5500, supplierId: "sup-1", brandName: "Amoxi-démo 500", laboratory: "Laboratoire fictif B",
    composition: [{ moleculeId: "amoxicilline", amount: 500, unit: "mg" }], concentration: { value: 500, unit: "mg/comprimé" }, routes: ["PO"],
    activeIngredient: "Amoxicilline 500 mg (fictif)", targetSpecies: "Chien, chat", indications: "Infections cutanées, urinaires et respiratoires à germes sensibles (texte fictif de démonstration).", shelf: "atb-compagnie", stockQty: 12,
  },
  {
    id: "prd-26", code: "MED-010", name: "Amoxicilline démo LA injectable 100 ml", form: "Suspension injectable", purchaseUnit: "Carton de 10", stockUnit: "Flacon", saleUnit: "Flacon", conversion: 10,
    purchasePrice: 6500, salePrice: 11000, supplierId: "sup-1", brandName: "Amoxi-LA démo 15 %", laboratory: "Laboratoire fictif C",
    composition: [{ moleculeId: "amoxicilline", amount: 150, unit: "mg/mL" }], concentration: { value: 150, unit: "mg/mL" }, routes: ["IM", "SC"],
    activeIngredient: "Amoxicilline 150 mg/mL (fictif)", targetSpecies: "Bovins, ovins, caprins, porcins", indications: "Infections respiratoires et digestives des ruminants et porcins (texte fictif).", withdrawalMeatDays: 28, withdrawalMilkDays: 3, shelf: "atb-rente", stockQty: 4,
  },
  {
    id: "prd-27", code: "MED-011", name: "Méloxicam démo injectable 5 mg/ml 20 ml", form: "Solution injectable", purchaseUnit: "Boîte de 5", stockUnit: "Flacon", saleUnit: "Flacon", conversion: 5,
    purchasePrice: 6000, salePrice: 10000, supplierId: "sup-1", brandName: "Mélox-démo inj 0,5 %", laboratory: "Laboratoire fictif C",
    composition: [{ moleculeId: "meloxicam", amount: 5, unit: "mg/mL" }], concentration: { value: 5, unit: "mg/mL" }, routes: ["SC", "IV"],
    activeIngredient: "Méloxicam 5 mg/mL (fictif)", targetSpecies: "Chien, chat", indications: "Douleur et inflammation post-opératoires (texte fictif).", shelf: "ains", stockQty: 3,
  },
  {
    id: "prd-28", code: "APR-004", name: "Ivermectine démo 1 % injectable 100 ml", form: "Solution injectable", purchaseUnit: "Carton de 12", stockUnit: "Flacon", saleUnit: "Flacon", conversion: 12,
    purchasePrice: 8800, salePrice: 14500, supplierId: "sup-3", brandName: "Iverm-démo 1 % 100 ml", laboratory: "Laboratoire fictif B",
    composition: [{ moleculeId: "ivermectine", amount: 10, unit: "mg/mL" }], concentration: { value: 1, unit: "%" }, routes: ["SC"], category: "antiparasitaire",
    activeIngredient: "Ivermectine 1 % (fictif)", targetSpecies: "Bovins, ovins, caprins, porcins", indications: "Nématodes gastro-intestinaux et pulmonaires, gale, poux (texte fictif).", withdrawalMeatDays: 35, shelf: "apr-rente", stockQty: 6,
  },
  {
    id: "prd-29", code: "APR-005", name: "Ivermectine démo pour-on 0,5 % 1 L", form: "Solution pour-on", purchaseUnit: "Carton de 6", stockUnit: "Flacon", saleUnit: "Flacon", conversion: 6,
    purchasePrice: 15000, salePrice: 23000, supplierId: "sup-3", brandName: "Iverm-démo pour-on", laboratory: "Laboratoire fictif D",
    composition: [{ moleculeId: "ivermectine", amount: 5, unit: "mg/mL" }], concentration: { value: 0.5, unit: "%" }, routes: ["Pour-on"], category: "antiparasitaire",
    activeIngredient: "Ivermectine 0,5 % pour-on (fictif)", targetSpecies: "Bovins", indications: "Parasites internes et externes des bovins, application sur la ligne du dos (texte fictif).", withdrawalMeatDays: 28, shelf: "apr-rente", stockQty: 0,
  },
  {
    id: "prd-30", code: "MED-012", name: "Oxytétracycline démo 10 % 100 ml", form: "Solution injectable", purchaseUnit: "Carton de 10", stockUnit: "Flacon", saleUnit: "Flacon", conversion: 10,
    purchasePrice: 2800, salePrice: 5000, supplierId: "sup-4", brandName: "Oxy-démo 10 %", laboratory: "Laboratoire fictif D",
    composition: [{ moleculeId: "oxytetracycline", amount: 100, unit: "mg/mL" }], concentration: { value: 100, unit: "mg/mL" }, routes: ["IM", "IV"],
    activeIngredient: "Oxytétracycline 100 mg/mL (fictif)", targetSpecies: "Bovins, ovins, caprins, volailles", indications: "Infections respiratoires, piétin, anaplasmose (texte fictif).", withdrawalMeatDays: 21, withdrawalMilkDays: 7, shelf: "atb-rente", stockQty: 9,
  },
  {
    id: "prd-31", code: "MED-013", name: "Enrofloxacine démo 10 % buvable 1 L", form: "Solution buvable", purchaseUnit: "Carton de 6", stockUnit: "Flacon", saleUnit: "Flacon", conversion: 6,
    purchasePrice: 18000, salePrice: 27000, supplierId: "sup-1", brandName: "Enro-démo 10 %", laboratory: "Laboratoire fictif B",
    composition: [{ moleculeId: "enrofloxacine", amount: 100, unit: "mg/mL" }], concentration: { value: 100, unit: "mg/mL" }, routes: ["PO"],
    activeIngredient: "Enrofloxacine 100 mg/mL (fictif)", targetSpecies: "Volailles", indications: "Colibacillose et mycoplasmose des volailles, dans l'eau de boisson (texte fictif).", withdrawalMeatDays: 7, shelf: "atb-rente", stockQty: 5,
  },
  {
    id: "prd-32", code: "MED-014", name: "Enrofloxacine démo 50 mg", form: "Comprimé", purchaseUnit: "Boîte de 10 plaquettes", stockUnit: "Plaquette", saleUnit: "Plaquette", conversion: 10,
    purchasePrice: 2600, salePrice: 5200, supplierId: "sup-1", brandName: "Enro-démo 50", laboratory: "Laboratoire fictif C",
    composition: [{ moleculeId: "enrofloxacine", amount: 50, unit: "mg" }], concentration: { value: 50, unit: "mg/comprimé" }, routes: ["PO"],
    activeIngredient: "Enrofloxacine 50 mg (fictif)", targetSpecies: "Chien, chat", indications: "Infections urinaires, cutanées et respiratoires (texte fictif).", shelf: "atb-compagnie", stockQty: 8,
  },
];

const PATCH: Record<string, Partial<Product>> = {
  "prd-01": { routes: ["PO"], targetSpecies: "Chien, chat", indications: "Infections à germes sensibles (texte fictif de démonstration)." },
  "prd-02": { routes: ["PO"], targetSpecies: "Chien", indications: "Douleur et inflammation chroniques (texte fictif)." },
  "prd-04": { routes: ["IM"], targetSpecies: "Bovins, ovins, caprins", indications: "Infections respiratoires et piétin (texte fictif)." },
  "prd-13": { routes: ["SC"], targetSpecies: "Bovins, ovins, caprins", indications: "Nématodes et parasites externes (texte fictif)." },
};

export function migrateToV24(db: DemoDB, demo = false): DemoDB {
  if (db.products.some((p) => p.id === "prd-25")) return { ...db, schemaVersion: 24 };
  // États réels (production / emptyState) : la migration n'ajoute que des
  // produits fictifs de démonstration — en mode structure, simple montée de version.
  if (!demo) return { ...db, schemaVersion: 24 };
  const products = db.products.map((p) => {
    // Le prix d'achat se lit par unité vendue (comme dans le module Marges) : le flacon de l'exemple coûte 2 500 FCFA.
    if (p.id === "prd-h02" && p.purchasePrice === 25000) return { ...p, purchasePrice: 2500 };
    const patch = PATCH[p.id];
    if (!patch) return p;
    const add: Partial<Product> = {};
    for (const [k, v] of Object.entries(patch) as [keyof Product, never][]) if (p[k] == null) (add as Record<string, unknown>)[k] = v;
    return { ...p, ...add };
  });
  const est = db.establishments[0];
  const day = db.seededAt.slice(0, 10);
  const exp = `${Number(day.slice(0, 4)) + 2}${day.slice(4)}`;
  const lots: StockLot[] = [];
  const movements: StockMovement[] = [];
  for (const { stockQty, ...x } of EXTRA) {
    const supplierId = db.suppliers.some((s) => s.id === x.supplierId) ? x.supplierId : db.suppliers[0]?.id ?? x.supplierId;
    products.push({ category: "medicament", description: "Article fictif de démonstration (comparateur).", alertThreshold: 3, status: "actif", ...x, supplierId });
    if (est && stockQty > 0) {
      lots.push({ id: `lot-${x.id}`, ref: `${x.code}-DEMO`, productId: x.id, supplierId, establishmentId: est.id, location: est.locations[0] ?? "Réserve", receivedAt: day, expiryDate: exp, qtyReceived: stockQty, qtyAvailable: stockQty, unitCost: x.purchasePrice, status: "disponible" });
      movements.push({ id: `mvt-${x.id}`, date: `${day}T08:00:00`, productId: x.id, lotId: `lot-${x.id}`, establishmentId: est.id, type: "reception", qty: stockQty, userId: db.users[0].id, note: "Stock initial de démonstration (comparateur)", opKey: `seed-${x.id}` });
    }
  }
  return { ...db, schemaVersion: 24, products, lots: [...db.lots, ...lots], movements: [...movements, ...db.movements] };
}
