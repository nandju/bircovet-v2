/**
 * Schéma v28 : composition analytique des produits, banque et caisses de dépenses.
 * - Base existante : on complète seulement la composition des aliments de démonstration encore présents.
 * - Nouvelle démonstration (`demo`) : quelques aliments et vitamines de démonstration, une caisse de dépenses
 *   confiée à l'accueil (proche de son seuil d'alerte), un versement en banque avec bordereau et un chèque à pointer.
 */
import { accountBalance } from "./calc";
import { addDays, uid } from "./format";
import type { Service } from "./services/core";
import { createExpense } from "./services/financesService";
import { payBill } from "./services/payablesService";
import { bankDeposit, replenishPettyCash, savePettyCash } from "./services/treasuryService";
import type { ActionCtx, DemoDB, Product, ProductNutrition } from "./types";

const N: Record<string, ProductNutrition> = {
  "prd-18": { per: "kg", packSize: 15, values: { proteines: 25, matieres_grasses: 14, cellulose: 3, cendres: 7.5, humidite: 10, energie: 3650, calcium: 1.2, phosphore: 0.9, vit_a: 15000, vit_d3: 1500, vit_e: 400 } },
  "prd-19": { per: "kg", packSize: 2, values: { proteines: 32, matieres_grasses: 14, cellulose: 2.5, cendres: 8, humidite: 8, energie: 3800, calcium: 1.1, phosphore: 0.95, vit_a: 20000, vit_d3: 1200, vit_e: 500 } },
  "prd-20": { per: "kg", packSize: 1, values: { calcium: 18, phosphore: 6, lysine: 4, methionine: 5, vit_a: 2000000, vit_d3: 500000, vit_e: 2500, vit_k3: 400, vit_b2: 1000, vit_b12: 3 } },
  "prd-05": { per: "L", packSize: 0.1, values: { vit_b1: 10000, vit_b2: 4000, vit_b6: 3000, vit_b12: 10 } },
};

const NEW: { p: Omit<Product, "id">; n: ProductNutrition }[] = [
  { p: { code: "ALI-004", name: "Aliment poulet de chair démarrage démo 50 kg", category: "aliment", subCategory: undefined, description: "Aliment complet fictif (démonstration).", purchaseUnit: "Sac", stockUnit: "Sac", saleUnit: "Sac", conversion: 1, alertThreshold: 3, purchasePrice: 17500, salePrice: 21000, supplierId: "sup-5", status: "actif", form: "Farine", targetSpecies: "Volailles (poulet de chair, 0–10 j)" }, n: { per: "kg", packSize: 50, values: { proteines: 22, matieres_grasses: 4.5, cellulose: 3.8, cendres: 6, humidite: 12, energie: 2950, calcium: 1, phosphore: 0.7, lysine: 1.3, methionine: 0.55, vit_a: 12000, vit_d3: 3000, vit_e: 30 } } },
  { p: { code: "ALI-005", name: "Aliment poulet de chair croissance démo 50 kg", category: "aliment", description: "Aliment complet fictif (démonstration).", purchaseUnit: "Sac", stockUnit: "Sac", saleUnit: "Sac", conversion: 1, alertThreshold: 3, purchasePrice: 16500, salePrice: 19500, supplierId: "sup-5", status: "actif", form: "Granulé", targetSpecies: "Volailles (poulet de chair, 11–24 j)" }, n: { per: "kg", packSize: 50, values: { proteines: 20, matieres_grasses: 5.5, cellulose: 4, cendres: 5.5, humidite: 12, energie: 3100, calcium: 0.9, phosphore: 0.65, lysine: 1.15, methionine: 0.5, vit_a: 10000, vit_d3: 2500, vit_e: 25 } } },
  { p: { code: "ALI-006", name: "Aliment pondeuse démo 50 kg", category: "aliment", description: "Aliment complet fictif (démonstration).", purchaseUnit: "Sac", stockUnit: "Sac", saleUnit: "Sac", conversion: 1, alertThreshold: 3, purchasePrice: 14500, salePrice: 17500, supplierId: "sup-5", status: "actif", form: "Farine", targetSpecies: "Volailles (pondeuses)" }, n: { per: "kg", packSize: 50, values: { proteines: 16.5, matieres_grasses: 3.5, cellulose: 4.5, cendres: 12, humidite: 12, energie: 2750, calcium: 3.8, phosphore: 0.6, lysine: 0.8, methionine: 0.4, vit_a: 10000, vit_d3: 2500, vit_e: 20 } } },
  { p: { code: "ALI-007", name: "Croquettes chiot démo 3 kg", category: "aliment", description: "Aliment sec fictif (démonstration).", purchaseUnit: "Sac", stockUnit: "Sac", saleUnit: "Sac", conversion: 1, alertThreshold: 3, purchasePrice: 9000, salePrice: 13500, supplierId: "sup-5", status: "actif", form: "Croquettes", targetSpecies: "Chien (chiot)" }, n: { per: "kg", packSize: 3, values: { proteines: 30, matieres_grasses: 18, cellulose: 2.5, cendres: 7, humidite: 9, energie: 3950, calcium: 1.3, phosphore: 1, vit_a: 22000, vit_d3: 1800, vit_e: 600 } } },
  { p: { code: "MED-090", name: "Vitamines AD3E démo solution buvable 1 L", category: "medicament", subCategory: undefined, description: "Complément vitaminé fictif (démonstration).", purchaseUnit: "Flacon", stockUnit: "Flacon", saleUnit: "Flacon", conversion: 1, alertThreshold: 3, purchasePrice: 4500, salePrice: 7500, supplierId: "sup-1", status: "actif", form: "Solution buvable", targetSpecies: "Volailles, ruminants" }, n: { per: "L", packSize: 1, values: { vit_a: 10000000, vit_d3: 2000000, vit_e: 5000 } } },
  { p: { code: "MED-091", name: "Vitamine C démo poudre 1 kg", category: "medicament", description: "Complément fictif (démonstration).", purchaseUnit: "Sachet", stockUnit: "Sachet", saleUnit: "Sachet", conversion: 1, alertThreshold: 3, purchasePrice: 3500, salePrice: 6000, supplierId: "sup-1", status: "actif", form: "Poudre hydrosoluble", targetSpecies: "Volailles" }, n: { per: "kg", packSize: 1, values: { vit_c: 100000 } } },
];

export function migrateToV28(db: DemoDB, now: string, demo = false): DemoDB {
  let cur: DemoDB = { ...db, schemaVersion: 28, products: db.products.map((p) => (N[p.id] && !p.nutrition ? { ...p, nutrition: N[p.id] } : p)) };
  if (!demo) return cur;

  const today = now.slice(0, 10);
  const est = cur.establishments.find((e) => e.id === "est-abj") ?? cur.establishments[0];
  for (const { p, n } of NEW) {
    if (cur.products.some((x) => x.code === p.code)) continue;
    const id = uid("prd");
    const product = { ...p, id, nutrition: n } as Product;
    if (!product.subCategory) delete product.subCategory;
    cur.products = [...cur.products, product];
    cur.lots = [...cur.lots, { id: uid("lot"), ref: `${p.code}-D1`, productId: id, supplierId: p.supplierId, establishmentId: est.id, location: est.locations[0] ?? "Pharmacie", receivedAt: addDays(today, -20), expiryDate: addDays(today, 240), qtyReceived: 8, qtyAvailable: 8, unitCost: p.purchasePrice, status: "disponible" }];
  }

  const dg = cur.users.find((u) => u.roleId === "dg");
  const holder = cur.users.find((u) => u.id === "u-acc");
  if (!dg || !holder) return cur;
  const at = (user: typeof dg, d: number, h = "10:00"): ActionCtx => ({ user, establishmentId: est.id, offline: false, now: `${addDays(today, d)}T${h}`, opKey: `migrateV28.${user.id}.${d}.${h}` });
  const step = <I, T>(svc: Service<I, T>, ctx: ActionCtx, input: I): T | undefined => {
    const r = svc(cur, ctx, input);
    if (!r.ok) return undefined;
    cur = r.db;
    return r.data;
  };
  const bankId = cur.accounts.find((a) => a.type === "banque")?.id;
  // Source de l'approvisionnement et du versement : le compte le mieux pourvu (le jeu de démonstration peut avoir une caisse à découvert).
  const richest = (types: string[]) => [...cur.accounts].filter((a) => types.includes(a.type)).sort((x, y) => accountBalance(cur, y.id) - accountBalance(cur, x.id))[0]?.id;
  const cashId = richest(["caisse", "banque"]);
  const depositFrom = richest(["caisse", "mobile_money"]);
  if (cashId) {
    const petty = step(savePettyCash, at(dg, -9, "08:00"), { name: "Caisse de dépenses", holderId: holder.id, purpose: "Dépenses courantes de la clinique", ceiling: 200000, alertAt: 50000 });
    if (petty) {
      step(replenishPettyCash, at(dg, -9, "08:05"), { accountId: petty, fromAccountId: cashId, amount: 200000, reference: "Reçu n° 001" });
      const spend = (d: number, label: string, category: string, amount: number) => step(createExpense, at(holder, d, "11:00"), { accountId: petty, category, label, amount, date: addDays(today, d) });
      spend(-8, "Carburant visite élevage (démonstration)", "Carburant", 25000);
      spend(-6, "Produits d'entretien (démonstration)", "Fournitures", 18500);
      spend(-5, "Crédit téléphonique (démonstration)", "Communication", 10000);
      spend(-3, "Réparation de la porte du chenil (démonstration)", "Maintenance", 45000);
      spend(-1, "Transport de prélèvements au laboratoire (démonstration)", "Divers", 64000);
    }
    if (bankId && depositFrom) step(bankDeposit, at(holder, -2, "15:00"), { fromAccountId: depositFrom, toAccountId: bankId, amount: 150000, reference: "BV-DEMO-2211", date: addDays(today, -2), note: "Recettes de la semaine (démonstration)" });
  }
  const bill = (cur.bills ?? []).find((b) => b.status === "ouverte" && b.kind !== "depot_vente");
  if (bill && bankId) step(payBill, at(dg, -1, "09:00"), { id: bill.id, amount: Math.min(50000, bill.amount), accountId: bankId, method: "cheque", reference: "CHQ-DEMO-0042" });
  return cur;
}
