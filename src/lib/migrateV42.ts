/**
 * Schéma v42 : normes des constantes et phrases rapides ajustables, charges fixes (échéancier), nature des dépenses,
 * catégories d'aliments (physiologique, entretien, diététique), calendrier propre à chaque suivi.
 * Toutes les bases : les nouvelles catégories d'aliments sont ajoutées à la liste des catégories d'articles.
 * Démonstration : trois charges fixes d'exemple (montants fictifs).
 */
import type { DemoDB, FixedCharge } from "./types";

const FOOD = ["complement", "cmv", "aliment_physiologique", "aliment_entretien", "aliment_dietetique"];

export function migrateToV42(db: DemoDB, now: string, demo = false): DemoDB {
  const cats = db.settings.productCategories ?? [];
  const productCategories = cats.length ? [...cats, ...FOOD.filter((c) => !cats.includes(c))] : cats;
  let fixedCharges = db.fixedCharges ?? [];
  if (demo && !fixedCharges.length) {
    const month = now.slice(0, 7);
    const acc = db.accounts.find((a) => a.type === "banque")?.id ?? db.accounts[0]?.id;
    const has = (c: string) => db.settings.expenseCategories.includes(c);
    const mk = (id: string, label: string, category: string, amount: number, dueDay: number): FixedCharge => ({ id, label, category: has(category) ? category : (db.settings.expenseCategories[0] ?? category), amount, frequency: "mensuel", dueDay, startMonth: month, remindDays: 5, accountId: acc, active: true, note: "Exemple de démonstration, montant fictif", createdAt: now });
    fixedCharges = [mk("fch-demo-1", "Loyer du cabinet (exemple)", "Loyer", 150000, 5), mk("fch-demo-2", "Électricité et eau (exemple)", "Électricité / eau", 45000, 15), mk("fch-demo-3", "Internet et téléphone (exemple)", "Communication", 25000, 10)];
  }
  return { ...db, schemaVersion: 42, settings: { ...db.settings, productCategories }, fixedCharges };
}
