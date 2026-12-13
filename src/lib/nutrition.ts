/**
 * Composition analytique des aliments, prémix, vitamines et minéraux,
 * et recherche par composition : « un aliment à environ 22 % de protéines brutes »,
 * « au moins 10 000 UI de vitamine A par kg »… avec une tolérance pour les valeurs proches.
 */
import { normalize } from "./format";
import type { DemoDB, NutrientKey, Product } from "./types";

export interface NutrientDef {
  key: NutrientKey;
  label: string;
  group: "Analyse" | "Minéraux" | "Oligo-éléments" | "Acides aminés" | "Vitamines" | "Énergie";
  /** Unité pour 1 kg ; pour 1 L, « /kg » devient « /L » et « % » reste un pourcentage. */
  unit: "%" | "kcal" | "UI" | "mg";
  /** Affiché d'office dans le formulaire (les autres sous « plus de nutriments »). */
  main?: boolean;
}

export const NUTRIENTS: NutrientDef[] = [
  { key: "proteines", label: "Protéines brutes", group: "Analyse", unit: "%", main: true },
  { key: "matieres_grasses", label: "Matières grasses brutes", group: "Analyse", unit: "%", main: true },
  { key: "cellulose", label: "Cellulose brute", group: "Analyse", unit: "%", main: true },
  { key: "cendres", label: "Cendres brutes", group: "Analyse", unit: "%", main: true },
  { key: "humidite", label: "Humidité", group: "Analyse", unit: "%" },
  { key: "energie", label: "Énergie (métabolisable)", group: "Énergie", unit: "kcal", main: true },
  { key: "calcium", label: "Calcium", group: "Minéraux", unit: "%", main: true },
  { key: "phosphore", label: "Phosphore", group: "Minéraux", unit: "%", main: true },
  { key: "sodium", label: "Sodium", group: "Minéraux", unit: "%" },
  { key: "magnesium", label: "Magnésium", group: "Minéraux", unit: "%" },
  { key: "potassium", label: "Potassium", group: "Minéraux", unit: "%" },
  { key: "chlore", label: "Chlore (chlorures)", group: "Minéraux", unit: "%" },
  { key: "omega3", label: "Acides gras oméga 3", group: "Analyse", unit: "%" },
  { key: "omega6", label: "Acides gras oméga 6", group: "Analyse", unit: "%" },
  { key: "fer", label: "Fer", group: "Oligo-éléments", unit: "mg" },
  { key: "zinc", label: "Zinc", group: "Oligo-éléments", unit: "mg" },
  { key: "cuivre", label: "Cuivre", group: "Oligo-éléments", unit: "mg" },
  { key: "manganese", label: "Manganèse", group: "Oligo-éléments", unit: "mg" },
  { key: "iode", label: "Iode", group: "Oligo-éléments", unit: "mg" },
  { key: "selenium", label: "Sélénium", group: "Oligo-éléments", unit: "mg" },
  { key: "cobalt", label: "Cobalt", group: "Oligo-éléments", unit: "mg" },
  { key: "lysine", label: "Lysine", group: "Acides aminés", unit: "%" },
  { key: "methionine", label: "Méthionine", group: "Acides aminés", unit: "%" },
  { key: "vit_a", label: "Vitamine A", group: "Vitamines", unit: "UI", main: true },
  { key: "vit_d3", label: "Vitamine D3", group: "Vitamines", unit: "UI", main: true },
  { key: "vit_e", label: "Vitamine E", group: "Vitamines", unit: "mg", main: true },
  { key: "vit_k3", label: "Vitamine K3", group: "Vitamines", unit: "mg" },
  { key: "vit_b1", label: "Vitamine B1", group: "Vitamines", unit: "mg" },
  { key: "vit_b2", label: "Vitamine B2", group: "Vitamines", unit: "mg" },
  { key: "vit_b6", label: "Vitamine B6", group: "Vitamines", unit: "mg" },
  { key: "vit_b12", label: "Vitamine B12", group: "Vitamines", unit: "mg" },
  { key: "vit_c", label: "Vitamine C", group: "Vitamines", unit: "mg" },
  { key: "vit_b3", label: "Vitamine B3 (niacine)", group: "Vitamines", unit: "mg" },
  { key: "vit_b5", label: "Vitamine B5 (acide pantothénique)", group: "Vitamines", unit: "mg" },
  { key: "biotine", label: "Biotine (vitamine B8)", group: "Vitamines", unit: "mg" },
  { key: "acide_folique", label: "Acide folique (vitamine B9)", group: "Vitamines", unit: "mg" },
  { key: "choline", label: "Chlorure de choline", group: "Vitamines", unit: "mg" },
  { key: "taurine", label: "Taurine", group: "Acides aminés", unit: "mg" },
  { key: "carnitine", label: "L-carnitine", group: "Acides aminés", unit: "mg" },
];

export const nutrientDef = (k: NutrientKey) => NUTRIENTS.find((n) => n.key === k)!;

/** Unité affichée : « % », « kcal/kg », « UI/L »… */
export const unitOf = (k: NutrientKey, per: "kg" | "L" = "kg") => {
  const u = nutrientDef(k).unit;
  return u === "%" ? "%" : `${u}/${per}`;
};

export const fmtNum = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: v < 10 ? 2 : v < 1000 ? 1 : 0 });

export type CriterionMode = "environ" | "min" | "max";
export interface Criterion {
  key: NutrientKey;
  mode: CriterionMode;
  value: number;
}

export interface NutritionHit {
  p: Product;
  /** « exact » : tous les critères respectés ; « proche » : dans la tolérance. */
  match: "exact" | "proche";
  /** Écart relatif le plus grand (0 = parfait). */
  gap: number;
  details: { c: Criterion; v: number; gap: number }[];
  /** Prix de vente ramené au kg (ou au litre) si le conditionnement est connu. */
  pricePerKg?: number;
  /** Coût d'1 kg de protéines brutes. */
  proteinCost?: number;
}

/** Écart relatif d'une valeur par rapport au critère (0 = critère respecté). */
function gapOf(c: Criterion, v: number): number {
  if (!(c.value > 0)) return 0;
  if (c.mode === "environ") return Math.abs(v - c.value) / c.value;
  if (c.mode === "min") return v >= c.value ? 0 : (c.value - v) / c.value;
  return v <= c.value ? 0 : (v - c.value) / c.value;
}

export function pricePerKg(p: Product): number | undefined {
  const size = p.nutrition?.packSize;
  return size && size > 0 && p.salePrice > 0 ? p.salePrice / size : undefined;
}

/**
 * Produits dont la composition répond aux critères, du plus juste au plus éloigné.
 * `tolerance` : écart accepté pour « environ » et pour les valeurs proches d'un minimum/maximum (0,15 = 15 %).
 */
export function searchByNutrition(db: DemoDB, criteria: Criterion[], opts: { tolerance: number; species?: string; text?: string; inStockOnly?: (p: Product) => boolean }): NutritionHit[] {
  const active = criteria.filter((c) => c.value > 0);
  const sp = normalize(opts.species ?? "");
  const tx = normalize(opts.text ?? "");
  const out: NutritionHit[] = [];
  for (const p of db.products) {
    const n = p.nutrition;
    if (!n || p.status !== "actif") continue;
    if (sp && !normalize(`${p.targetSpecies ?? ""} ${p.name} ${p.subCategory ?? ""}`).includes(sp)) continue;
    if (tx && !normalize(`${p.name} ${p.brandName ?? ""} ${p.laboratory ?? ""}`).includes(tx)) continue;
    if (opts.inStockOnly && !opts.inStockOnly(p)) continue;
    const details: NutritionHit["details"] = [];
    let ok = true;
    for (const c of active) {
      const v = n.values[c.key];
      if (v === undefined) {
        ok = false;
        break;
      }
      details.push({ c, v, gap: gapOf(c, v) });
    }
    if (!ok) continue;
    const gap = details.reduce((m, d) => Math.max(m, d.gap), 0);
    const exact = details.every((d) => (d.c.mode === "environ" ? d.gap <= 0.02 : d.gap === 0));
    if (!exact && gap > opts.tolerance) continue;
    const ppk = pricePerKg(p);
    const prot = n.values.proteines;
    out.push({ p, match: exact ? "exact" : "proche", gap, details, pricePerKg: ppk, proteinCost: ppk && prot ? ppk / (prot / 100) : undefined });
  }
  return out.sort((a, b) => Number(a.match === "proche") - Number(b.match === "proche") || a.gap - b.gap || (a.pricePerKg ?? Infinity) - (b.pricePerKg ?? Infinity));
}

/** Nutriments renseignés au moins une fois (pour proposer des critères utiles). */
export const usedNutrients = (db: DemoDB) => NUTRIENTS.filter((n) => db.products.some((p) => p.nutrition?.values[n.key] !== undefined));
