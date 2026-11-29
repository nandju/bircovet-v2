/**
 * Recherche et comparaison des produits : par nom, molécule, indication, laboratoire ou espèce,
 * avec prix d'achat, prix de vente, marge et prix rapporté au principe actif.
 *
 * Convention (la même que le module Marges) : `purchasePrice` est le coût d'achat d'une unité vendue,
 * `salePrice` son prix de vente. Un produit sans prix de vente (usage interne) n'a pas de marge.
 */
import { productStock } from "./calc";
import { norm, type Molecule } from "./pharma/model";
import { allMolecules } from "./pharma/state";
import type { DemoDB, Product } from "./types";

export interface Economics {
  purchase: number;
  sale: number;
  /** Marge brute par unité vendue (vente - achat), null si le produit n'est pas vendu. */
  margin: number | null;
  /** Marge en % du prix de vente (taux de marque). */
  marginPct: number | null;
  /** Coefficient multiplicateur (vente / achat). */
  coef: number | null;
}

export function economics(p: Pick<Product, "purchasePrice" | "salePrice">): Economics {
  const purchase = p.purchasePrice || 0;
  const sale = p.salePrice || 0;
  if (!sale) return { purchase, sale, margin: null, marginPct: null, coef: null };
  const margin = sale - purchase;
  return { purchase, sale, margin, marginPct: margin / sale, coef: purchase > 0 ? sale / purchase : null };
}

/** Molécules d'un produit : composition liée à l'Index, sinon rien (le texte libre reste cherchable). */
export function productMolecules(p: Product, mols: Molecule[]): Molecule[] {
  return (p.composition ?? []).map((c) => mols.find((m) => m.id === c.moleculeId)).filter((m): m is Molecule => !!m);
}

/** Volume ou contenance d'une unité vendue, lu dans le libellé (« 50 ml », « 1 L »). */
export function unitVolumeMl(p: Product): number | null {
  const txt = `${p.name} ${p.saleUnit} ${p.brandName ?? ""}`;
  const m = txt.match(/(\d+(?:[.,]\d+)?)\s*(ml|mL|l|L)\b/);
  if (!m) return null;
  const v = Number(m[1].replace(",", "."));
  return /^l$/i.test(m[2]) ? v * 1000 : v;
}

/**
 * Quantité (mg) d'une molécule dans une unité vendue, quand on peut la calculer :
 * comprimé dosé en mg, flacon de poudre, ou solution en mg/mL dont le volume figure dans le libellé.
 */
export function activeMgPerUnit(p: Product, moleculeId: string): number | null {
  const c = p.composition?.find((x) => x.moleculeId === moleculeId);
  if (!c) return null;
  if (p.vial && p.composition?.length === 1) {
    const tot = p.vial.components.reduce((s, x) => s + x.mg, 0);
    if (tot > 0) return tot;
  }
  // Dosage par comprimé : valable seulement si l'unité vendue est le comprimé (une plaquette en contient plusieurs).
  if (c.amount && (c.unit === "mg" || c.unit === "mg/comprimé")) return /comprim|g[ée]lule|unit[ée]/i.test(p.saleUnit) ? c.amount : null;
  if (c.amount && c.unit === "mg/mL") {
    const v = unitVolumeMl(p);
    return v ? c.amount * v : null;
  }
  return null;
}

/** Prix d'1 g de principe actif, à l'achat et pour le client. */
export function pricePerGram(p: Product, moleculeId: string): { purchase: number | null; sale: number | null } {
  const mg = activeMgPerUnit(p, moleculeId);
  if (!mg) return { purchase: null, sale: null };
  return { purchase: p.purchasePrice ? (p.purchasePrice / mg) * 1000 : null, sale: p.salePrice ? (p.salePrice / mg) * 1000 : null };
}

export interface CompareFilters {
  category?: string;
  species?: string;
  form?: string;
  route?: string;
  /** "stock" : en stock seulement ; "rupture" : stock épuisé. */
  availability?: "" | "stock" | "rupture";
  use?: "" | "veto" | "humain";
  status?: string;
}

export interface ProductRow {
  p: Product;
  molecules: Molecule[];
  eco: Economics;
  stock: number;
}

function haystack(p: Product, mols: Molecule[]): string {
  return norm(
    [
      p.name,
      p.code,
      p.brandName,
      p.laboratory,
      p.activeIngredient,
      p.description,
      p.indications,
      p.targetSpecies,
      p.form,
      p.subCategory,
      ...mols.flatMap((m) => [m.name, ...m.synonyms]),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/** Recherche : tous les mots doivent apparaître (nom, molécule, indication, laboratoire, espèce…). */
export function searchProducts(db: DemoDB, query: string, f: CompareFilters, today: string): ProductRow[] {
  const mols = allMolecules(db);
  const words = norm(query).split(/\s+/).filter(Boolean);
  return db.products
    .map((p) => ({ p, molecules: productMolecules(p, mols), eco: economics(p), stock: productStock(db, p.id, undefined, today) }))
    .filter(({ p, molecules, stock }) => {
      if (f.category && p.category !== f.category) return false;
      if (f.status && p.status !== f.status) return false;
      if (f.form && p.form !== f.form) return false;
      if (f.route && !(p.routes ?? []).includes(f.route)) return false;
      if (f.species && !norm(p.targetSpecies ?? "").includes(norm(f.species))) return false;
      if (f.use === "humain" && !p.humanUse) return false;
      if (f.use === "veto" && p.humanUse) return false;
      if (f.availability === "stock" && stock <= 0) return false;
      if (f.availability === "rupture" && stock > 0) return false;
      if (!words.length) return true;
      const h = haystack(p, molecules);
      return words.every((w) => h.includes(w));
    });
}

export interface MoleculeGroup {
  molecule: Molecule;
  rows: ProductRow[];
  /** Produit le moins cher à l'achat, au prix de vente, et celui qui laisse la meilleure marge. */
  cheapestPurchase?: string;
  cheapestSale?: string;
  bestMargin?: string;
  bestMarginPct?: string;
  /** Base de comparaison des prix : au gramme de principe actif, ou à l'unité vendue. */
  basis?: "gramme" | "unite";
  /** Écart de prix de vente entre le moins cher et le plus cher (FCFA). */
  saleSpread: number;
}

const argBy = (rows: ProductRow[], val: (r: ProductRow) => number | null, dir: 1 | -1): string | undefined => {
  let best: ProductRow | undefined;
  let bv = 0;
  for (const r of rows) {
    const v = val(r);
    if (v == null) continue;
    if (!best || v * dir < bv * dir) {
      best = r;
      bv = v;
    }
  }
  return best?.p.id;
};

/**
 * Regroupe les résultats par molécule. Un produit à plusieurs molécules apparaît dans chacune.
 * Les groupes sont triés : d'abord ceux qui comptent le plus de produits (comparaison utile).
 */
export function groupByMolecule(rows: ProductRow[]): { groups: MoleculeGroup[]; others: ProductRow[] } {
  const map = new Map<string, MoleculeGroup>();
  const others: ProductRow[] = [];
  for (const r of rows) {
    if (!r.molecules.length) {
      others.push(r);
      continue;
    }
    for (const m of r.molecules) {
      const g = map.get(m.id) ?? { molecule: m, rows: [], saleSpread: 0 };
      g.rows.push(r);
      map.set(m.id, g);
    }
  }
  const groups = [...map.values()].map((g) => {
    const sold = g.rows.filter((r) => r.eco.sale > 0);
    const sales = sold.map((r) => r.eco.sale);
    const multi = g.rows.length > 1;
    const bought = g.rows.filter((r) => r.eco.purchase > 0);
    // Au gramme si tous les produits comparés ont un prix au gramme ; sinon à l'unité vendue.
    const perGramP = bought.every((r) => pricePerGram(r.p, g.molecule.id).purchase != null);
    const perGramS = sold.every((r) => pricePerGram(r.p, g.molecule.id).sale != null);
    return {
      ...g,
      cheapestPurchase: multi ? argBy(bought, (r) => (perGramP ? pricePerGram(r.p, g.molecule.id).purchase : r.eco.purchase), 1) : undefined,
      cheapestSale: multi ? argBy(sold, (r) => (perGramS ? pricePerGram(r.p, g.molecule.id).sale : r.eco.sale), 1) : undefined,
      basis: (perGramP && perGramS ? "gramme" : "unite") as "gramme" | "unite",
      bestMargin: multi ? argBy(sold, (r) => r.eco.margin, -1) : undefined,
      bestMarginPct: multi ? argBy(sold, (r) => r.eco.marginPct, -1) : undefined,
      saleSpread: sales.length > 1 ? Math.max(...sales) - Math.min(...sales) : 0,
    };
  });
  groups.sort((a, b) => b.rows.length - a.rows.length || a.molecule.name.localeCompare(b.molecule.name, "fr"));
  return { groups, others };
}

/** Produits qui partagent au moins une molécule avec `p` (alternatives), hors `p` lui-même. */
export function alternativesOf(db: DemoDB, p: Product): Product[] {
  const ids = new Set((p.composition ?? []).map((c) => c.moleculeId));
  if (!ids.size) return [];
  return db.products.filter((x) => x.id !== p.id && x.status === "actif" && (x.composition ?? []).some((c) => ids.has(c.moleculeId)));
}
