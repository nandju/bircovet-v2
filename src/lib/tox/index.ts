import { lotUsable } from "../calc";
import { normalize } from "../format";
import type { DemoDB, ToxValidation } from "../types";
import { TOX_AVOID, TOX_DOSES, TOX_DRUGS, TOX_PRODUCTS, TOX_STEPS, type ToxDomain, type ToxDose, type ToxProduct, type ToxSpecies } from "./data";
import { FARM_AVOID, FARM_DOSES, FARM_PRODUCTS, FARM_STEPS } from "./farm";

export * from "./data";

export const TOX: Record<ToxDomain, { species: ToxSpecies[]; doses: ToxDose[]; products: ToxProduct[]; steps: string[]; avoid: string[] }> = {
  compagnie: { species: ["chien", "chat"], doses: TOX_DOSES, products: TOX_PRODUCTS, steps: TOX_STEPS, avoid: TOX_AVOID },
  elevage: { species: ["bovin", "ovin", "caprin", "porcin", "cheval", "volaille"], doses: FARM_DOSES, products: FARM_PRODUCTS, steps: FARM_STEPS, avoid: FARM_AVOID },
};
export const SPECIES_LABEL: Record<ToxSpecies, string> = { chien: "Chien", chat: "Chat", bovin: "Bovin", ovin: "Mouton", caprin: "Chèvre", porcin: "Porc", cheval: "Cheval", volaille: "Volaille" };

/** Empreinte du contenu : s'il change, le vétérinaire le relit. */
export const toxHash = (domain: ToxDomain): string => {
  const x = TOX[domain];
  const text = JSON.stringify([x.doses, x.products, x.steps, x.avoid]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
};
type Db = Pick<DemoDB, "toxValidation" | "toxFarmValidation">;
/** Dernière validation, même si le contenu a changé depuis. */
export const toxLastValidation = (db: Db, domain: ToxDomain): ToxValidation | undefined => (domain === "elevage" ? db.toxFarmValidation : db.toxValidation);
export const toxValidationOf = (db: Db, domain: ToxDomain): ToxValidation | undefined => {
  const v = toxLastValidation(db, domain);
  return v?.hash === toxHash(domain) ? v : undefined;
};
const domainOf = (s: ToxSpecies): ToxDomain => (TOX.compagnie.species.includes(s) ? "compagnie" : "elevage");
/** Aucune dose tant qu'un vétérinaire n'a pas validé ; bornes de la clinique si elle les a changées. */
export function usableToxDoses(db: Db, species: ToxSpecies): ToxDose[] {
  const domain = domainOf(species);
  const v = toxValidationOf(db, domain);
  if (!v) return [];
  return TOX[domain].doses.filter((d) => d.species.includes(species) && !v.doses[d.id]?.off).map((d) => ({ ...d, min: v.doses[d.id]?.min ?? d.min, max: v.doses[d.id]?.max ?? d.max }));
}

/** Quantité (mg, µg, g ou ml) et volume pour une dose choisie. */
export function toxAmount(d: ToxDose, dose: number, kg: number, conc?: number): { amount: number; unit: string; ml?: number; capped: boolean } | null {
  if (d.unit === "l/animal") return dose > 0 ? { amount: dose, unit: "l", capped: false } : null;
  if (!(dose > 0) || !(kg > 0)) return null;
  const unit = d.unit.split("/")[0]!;
  const capped = d.cap !== undefined && dose * kg > d.cap;
  const amount = capped ? d.cap! : dose * kg;
  const per = TOX_DRUGS[d.drug]?.concUnit?.split("/")[0];
  const factor = unit === per ? 1 : unit === "mg" && per === "µg" ? 1000 : unit === "µg" && per === "mg" ? 1 / 1000 : undefined;
  return { amount, unit, ml: unit === "ml" ? amount : factor !== undefined && conc && conc > 0 ? (amount * factor) / conc : undefined, capped };
}
/** Lisible : 24 g plutôt que 24 000 mg, 1 mg plutôt que 1 000 µg, 2 l plutôt que 2 000 ml. */
export function bigUnit(x: number, unit: string): [number, string] {
  const up: Record<string, string> = { mg: "g", "µg": "mg", ml: "l", g: "kg" };
  return x >= 1000 && up[unit] ? [x / 1000, up[unit]!] : [x, unit];
}
/** À plus du double ou moins de la moitié de toutes les présentations courantes : probable erreur de saisie. */
export const oddToxConc = (drug: string, conc?: number): boolean => {
  const l = TOX_DRUGS[drug]?.conc;
  return !!l?.length && conc !== undefined && conc > 0 && !l.some((x) => conc >= x / 2 && conc <= x * 2);
};
export const ODD_CONC = "Concentration inhabituelle : relisez l'étiquette.";
export function toxWeightWarning(species: ToxSpecies, kg: number): string | undefined {
  const max: Record<ToxSpecies, number> = { chien: 90, chat: 12, bovin: 1200, ovin: 150, caprin: 120, porcin: 350, cheval: 900, volaille: 15 };
  if (kg > max[species]) return `${SPECIES_LABEL[species]} de plus de ${max[species]} kg : vérifiez le poids.`;
  return kg < 0.2 ? "Moins de 200 g : vérifiez le poids." : undefined;
}
/** Stock utilisable (lots non périmés). */
export function toxStock(db: DemoDB, drug: string, today: string, establishmentId?: string) {
  const re = TOX_DRUGS[drug]?.match;
  const products = re ? db.products.filter((p) => re.test(normalize(`${p.name} ${p.activeIngredient ?? ""}`))) : [];
  const lots = db.lots.filter((l) => products.some((p) => p.id === l.productId) && (!establishmentId || l.establishmentId === establishmentId) && lotUsable(l, today)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  return { known: products.length > 0, qty: lots.reduce((s, l) => s + l.qtyAvailable, 0), next: lots[0]?.expiryDate };
}
export const toxSpeciesOf = (species: string): ToxSpecies | undefined => (/^chien/i.test(species) ? "chien" : /^chat/i.test(species) ? "chat" : undefined);
