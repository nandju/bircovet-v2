/**
 * Produits du catalogue dans le calculateur de dose : une posologie par espèce saisie sur la fiche du produit
 * (d'après la notice) devient une recommandation calculable, retrouvée par le nom commercial ou le nom en pharmacie.
 */
import type { DemoDB, Product, ProductDose } from "../types";
import { purposeLabel } from "./purpose";
import { norm, speciesOf, type Molecule, type Posology, type SpeciesCode } from "./model";

export const DOSE_UNITS_CALC = ["mg/kg", "µg/kg", "g/kg", "mL/kg", "UI/kg", "mg/L", "g/L", "mL/L"] as const;
export const PRODUCT_MOL = "prd-";
export const productIdOfMol = (molId: string) => (molId.startsWith(PRODUCT_MOL) ? molId.slice(PRODUCT_MOL.length) : undefined);

export function dosePosology(p: Product, d: ProductDose, i: number): Posology {
  const max = d.max && d.max > d.min ? d.max : d.min;
  return {
    id: `${PRODUCT_MOL}${p.id}-${i}`,
    ficheId: p.id,
    species: d.species,
    purpose: d.purpose,
    scheme: `Fiche du produit · ${purposeLabel(d.purpose) || "Usage non précisé"}${d.note ? ` · ${d.note}` : ""}`,
    min: d.min,
    max,
    unit: d.unit,
    bound: "fourchette",
    route: d.route?.trim() || "voie de la notice",
    frequency: [d.frequency, d.duration].filter(Boolean).join(", ") || "selon la notice",
    perDay: null,
    alert: { level: "info", text: `Posologie saisie sur la fiche de ${p.brandName ?? p.name} (notice du fabricant). Vérifiez-la sur la notice en cas de doute.` },
  };
}

const usable = (p: Product) => !p.deleted && p.status === "actif" && !p.humanUse;

/** Une « molécule » par produit qui a au moins une posologie par espèce. */
export function productMolecules(db: DemoDB): Molecule[] {
  return db.products
    .filter((p) => usable(p) && (p.speciesDoses?.length ?? 0) > 0)
    .map((p) => {
      const posologies = p.speciesDoses!.map((d, i) => dosePosology(p, d, i));
      return {
        id: `${PRODUCT_MOL}${p.id}`,
        name: p.brandName ?? p.name,
        synonyms: [p.brandName ? p.name : "", p.activeIngredient ?? ""].filter(Boolean),
        family: "autre",
        species: Array.from(new Set(posologies.map((x) => x.species))),
        posologies,
        added: true,
        amm: false,
        anecdotal: false,
        fiches: [],
      };
    });
}

/** Produits de la pharmacie qui répondent à la recherche (nom, nom commercial, principe actif, code). */
export function productHits(db: DemoDB, needle: string, max = 8): Product[] {
  const t = norm(needle.trim());
  if (t.length < 2) return [];
  return db.products.filter((p) => !p.deleted && p.status === "actif" && norm(`${p.name} ${p.brandName ?? ""} ${p.activeIngredient ?? ""} ${p.code}`).includes(t)).slice(0, max);
}

export const speciesNames = (codes: string[]) => codes.map((c) => speciesOf(c)?.name ?? c).join(", ");

/** Ancien « dosage structuré » (une dose, espèces en texte) → posologies par espèce. */
export function legacyDoses(p: Product): ProductDose[] {
  if (!p.dosage || !(p.dosage.perKg > 0)) return [];
  const map: Record<string, SpeciesCode> = { chien: "ch", chiens: "ch", canin: "ch", canins: "ch", chat: "ca", chats: "ca", felin: "ca", felins: "ca", lapin: "la", lapins: "la", bovin: "bo", bovins: "bo", ovin: "ov", ovins: "ov", mouton: "ov", moutons: "ov", caprin: "cp", caprins: "cp", chevre: "cp", chevres: "cp", cheval: "eq", chevaux: "eq", equin: "eq", equins: "eq", porc: "po", porcs: "po", porcin: "po", porcins: "po" };
  const unit = p.dosage.unit.replace(/^ml\//i, "mL/").replace(/^ui\//i, "UI/").replace(/^mL\/L eau$/i, "mL/L");
  if (!(DOSE_UNITS_CALC as readonly string[]).includes(unit)) return [];
  const sp = Array.from(new Set(norm(p.dosage.species ?? "").split(/[^a-z]+/).map((w) => map[w]).filter((x): x is SpeciesCode => !!x)));
  return sp.map((s) => ({ species: s, min: p.dosage!.perKg, unit, note: p.dosage!.note }));
}
