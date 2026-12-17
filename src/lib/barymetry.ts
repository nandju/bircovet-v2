/**
 * Estimation du poids vif à partir des mensurations (barymétrie). Estimations indicatives, à valider :
 * une bascule reste la référence, et chaque race a ses propres tables.
 */

export interface Measures {
  /** Tour de poitrine (périmètre thoracique), en cm, pris juste derrière les épaules. */
  chestCm?: number;
  /** Longueur du corps, en cm : de la pointe de l'épaule à la pointe de la fesse (ischion). */
  lengthCm?: number;
}

export interface WeightEstimate {
  kg: number;
  method: string;
  source: string;
}

const IN = 2.54;
const LB = 0.4536;
/** Formule « tour de poitrine² × longueur ÷ k » en pouces → livres, ramenée en kg. */
const girthLength = (m: Required<Measures>, k: number) => Math.round(((m.chestCm / IN) ** 2 * (m.lengthCm / IN) / k) * LB);

export const BARYMETRY_SOURCES = {
  crevat: "Formule de Crevat, P = 80 × TP³ (TP en m) — citée dans Marcenac et Aublet (1980), Indian Journal of Animal Sciences",
  schaeffer: "Formule de Schaeffer, poids (lb) = TP² × L ÷ 300 (en pouces) — Oregon State University Extension, « Weight calculator »",
  porc: "Porc : poids (lb) = TP² × L ÷ 400 (en pouces) — Oregon State University Extension, « Weight calculator »",
  petitsRuminants: "Mouton, chèvre : poids (lb) = TP² × L ÷ 300 (en pouces) — Washington State University Extension, « Heart girth and weight »",
  cheval: "Cheval adulte : poids (kg) = TP² × L ÷ 11 900 (en cm) — Carroll et Huntington, Equine Vet J, 1988 ; Ontario OMAFRA, « Estimating body weight of horses »",
  ane: "Âne adulte : poids (kg) = TP^2,12 × L^0,688 ÷ 3 801 (en cm, longueur du coude à la pointe de la fesse) — Pearson et Ouassat, Vet Rec, 1996",
};

/** Estimations possibles pour une espèce, selon les mensurations saisies (la plus complète en premier). */
export function estimateWeight(species: string, m: Measures): WeightEstimate[] {
  const s = species.toLowerCase();
  const out: WeightEstimate[] = [];
  const both = m.chestCm && m.lengthCm ? (m as Required<Measures>) : null;
  if (/bovin|vache|taureau|veau|zébu|zebu/.test(s)) {
    if (both) out.push({ kg: girthLength(both, 300), method: "Tour de poitrine et longueur (Schaeffer)", source: BARYMETRY_SOURCES.schaeffer });
    if (m.chestCm) out.push({ kg: Math.round((80 * (m.chestCm / 100) ** 3) / 5) * 5, method: "Tour de poitrine seul (Crevat)", source: BARYMETRY_SOURCES.crevat });
  } else if (/porc|truie|verrat|porcelet/.test(s)) {
    if (both) out.push({ kg: girthLength(both, 400), method: "Tour de poitrine et longueur", source: BARYMETRY_SOURCES.porc });
  } else if (/(^|[^a-zà-ÿ])[âa]nes?($|[^a-zà-ÿ])|[âa]nesse|baudet|bourricot/.test(s)) {
    if (both) out.push({ kg: Math.round(both.chestCm ** 2.12 * both.lengthCm ** 0.688 / 3801), method: "Tour de poitrine et longueur (âne adulte)", source: BARYMETRY_SOURCES.ane });
  } else if (/cheval|[ée]quid|jument|[ée]talon|poney|hongre/.test(s)) {
    if (both) out.push({ kg: Math.round((both.chestCm ** 2 * both.lengthCm) / 11900), method: "Tour de poitrine et longueur (cheval adulte)", source: BARYMETRY_SOURCES.cheval });
    if (both && /[ée]quid/.test(s)) out.push({ kg: Math.round(both.chestCm ** 2.12 * both.lengthCm ** 0.688 / 3801), method: "Si c'est un âne", source: BARYMETRY_SOURCES.ane });
  } else if (/ovin|caprin|mouton|brebis|chèvre|chevre|bélier|belier|bouc/.test(s)) {
    if (both) out.push({ kg: girthLength(both, 300), method: "Tour de poitrine et longueur", source: BARYMETRY_SOURCES.petitsRuminants });
  }
  return out;
}

/** L'espèce a-t-elle une formule de barymétrie dans Cliva ? */
export const hasBarymetry = (species: string) => /bovin|vache|taureau|veau|zébu|zebu|porc|truie|verrat|porcelet|ovin|caprin|mouton|brebis|chèvre|chevre|bélier|belier|bouc|cheval|[ée]quid|jument|[ée]talon|poney|hongre|(^|[^a-zà-ÿ])[âa]nes?($|[^a-zà-ÿ])|[âa]nesse|baudet/i.test(species);
