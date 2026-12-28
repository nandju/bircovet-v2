/**
 * Alimentation du chien et du chat : densité énergétique d'un aliment (NRC 2006), besoin énergétique
 * (FEDIAF 2020, équation de Klein pour le chiot, NRC 2006 pour le chaton), besoins nutritionnels en g/Mcal
 * (FEDIAF 2020, ajustés à la restriction énergétique), quantité à distribuer et aliments conseillés.
 * Aide au calcul : la ration reste une décision du vétérinaire, à ajuster sur la pesée et la note d'état corporel.
 */
import { repurchaseSentence } from "./repurchase";
import type { NutritionProfile, NutritionStage, PetFood, PetFoodNutrient, PetFoodStage } from "./types";

/* ---------------- Facteurs de correction ---------------- */

export const DOG_BREEDS = [
  { key: "autre", label: "Autre race ou croisé", k: 1 },
  { key: "nordique", label: "Nordique (husky, malamute…)", k: 0.8 },
  { key: "retriever", label: "Retriever (labrador, golden)", k: 0.8 },
  { key: "cocker_beagle", label: "Cocker, beagle", k: 0.9 },
  { key: "molosse", label: "Terre-Neuve, Leonberg", k: 0.9 },
  { key: "levrier", label: "Lévrier, dogue allemand", k: 1.1 },
];
export const CAT_BREEDS = [
  { key: "autre", label: "Autre race ou européen", k: 1 },
  { key: "sphynx", label: "Sphynx", k: 1.2 },
];
export const DOG_ACTIVITY = [
  { key: "sedentaire", label: "Sédentaire (moins d'1 h par jour, en laisse)", k: 0.8 },
  { key: "calme", label: "Peu actif (1 h par jour en laisse)", k: 0.9 },
  { key: "normal", label: "Normal (plus d'1 h par jour, en partie sans laisse)", k: 1 },
  { key: "actif", label: "Actif (sport 1 à 7 h par semaine)", k: 1.2 },
  { key: "athlete", label: "Athlète, chien de travail (plus de 7 h par semaine)", k: 1.4 },
];
export const CAT_ACTIVITY = [
  { key: "interieur", label: "Intérieur (balcon éventuel)", k: 1 },
  { key: "exterieur_partiel", label: "Sort moins de la moitié de la journée", k: 1.1 },
  { key: "exterieur", label: "Sort plus de la moitié de la journée", k: 1.2 },
];
export const STAGES: { key: NutritionStage; label: string }[] = [
  { key: "croissance", label: "Croissance" },
  { key: "adulte", label: "Adulte" },
  { key: "senior", label: "Senior" },
  { key: "gestation", label: "Gestation" },
  { key: "lactation", label: "Lactation" },
];
export const FOOD_STAGES: { key: PetFoodStage; label: string }[] = [
  { key: "croissance", label: "Croissance (chiot, chaton)" },
  { key: "adulte", label: "Adulte" },
  { key: "senior", label: "Senior" },
  { key: "sterilise", label: "Stérilisé" },
  { key: "light", label: "Light, contrôle du poids" },
  { key: "reproduction", label: "Reproduction" },
  { key: "dietetique", label: "Diététique (sur indication)" },
];
export const FOOD_NUTRIENTS: { key: PetFoodNutrient; label: string; main?: boolean }[] = [
  { key: "proteines", label: "Protéines", main: true },
  { key: "matieres_grasses", label: "Matières grasses", main: true },
  { key: "cellulose", label: "Cellulose brute", main: true },
  { key: "cendres", label: "Cendres brutes", main: true },
  { key: "humidite", label: "Humidité", main: true },
  { key: "calcium", label: "Calcium", main: true },
  { key: "phosphore", label: "Phosphore", main: true },
  { key: "sodium", label: "Sodium" },
  { key: "magnesium", label: "Magnésium" },
  { key: "potassium", label: "Potassium" },
  { key: "omega3", label: "Oméga 3" },
  { key: "omega6", label: "Oméga 6" },
  { key: "epa_dha", label: "EPA + DHA" },
];

const kOf = (list: { key: string; k: number }[], key: string) => list.find((x) => x.key === key)?.k ?? 1;

/** Poids maigre estimé d'après la note d'état corporel sur 9 (environ 10 % de poids par point au-dessus de 5). */
export const leanWeight = (weight: number, bcs: number) => (weight * 100) / (100 + (bcs - 5) * 10);

/* ---------------- Densité énergétique d'un aliment ---------------- */

export interface FoodAnalysis {
  /** Énergie métabolisable retenue (kcal/kg) : celle du fabricant si connue, sinon NRC 2006. */
  me: number;
  meNrc: number;
  meSource: "fabricant" | "NRC 2006";
  /** Humidité utilisée (%), et si elle a été estimée faute d'être sur l'étiquette. */
  moisture: number;
  moistureEstimated: boolean;
  /** v126 : valeurs absentes de l'étiquette qui rendent l'énergie calculée trop haute. */
  missing: ("cendres" | "cellulose")[];
  /** Extractif non azoté (glucides digestibles, %). */
  ena: number;
  /** Teneurs en % de matière sèche. */
  dm: Partial<Record<PetFoodNutrient | "ena", number>>;
  /** Teneurs en g par Mcal d'énergie métabolisable. */
  perMcal: Partial<Record<PetFoodNutrient, number>>;
  caP?: number;
  w6w3?: number;
  /** Rapport protéines / phosphore (indicateur de la qualité des protéines des aliments adultes). */
  rpp?: number;
  kcalPer100g: number;
}

export function analyzeFood(f: Pick<PetFood, "species" | "form" | "values" | "knownMe">): FoodAnalysis {
  const v = f.values;
  const moistureEstimated = v.humidite === undefined;
  const moisture = v.humidite ?? (f.form === "humide" ? 78 : f.form === "menager" ? 60 : 9);
  const P = v.proteines ?? 0, F = v.matieres_grasses ?? 0, CF = v.cellulose ?? 0, ash = v.cendres ?? 0;
  const ena = Math.max(0, 100 - P - F - CF - ash - moisture);
  const dmf = (100 - moisture) / 100;
  const cfDm = dmf > 0 ? CF / dmf : 0;
  const ge = 5.7 * P * 10 + 9.4 * F * 10 + 4.1 * (ena + CF) * 10;
  const dig = f.species === "chat" ? 87.9 - 0.88 * cfDm : 91.2 - 1.43 * cfDm;
  const meNrc = Math.max(0, (ge * dig) / 100 - (f.species === "chat" ? 0.77 : 1.04) * P * 10);
  const me = f.knownMe && f.knownMe > 0 ? f.knownMe : meNrc;
  const perMcal: FoodAnalysis["perMcal"] = {};
  const dm: FoodAnalysis["dm"] = { ena: dmf > 0 ? ena / dmf : undefined };
  for (const n of FOOD_NUTRIENTS) {
    const x = v[n.key];
    if (x === undefined || n.key === "humidite") continue;
    if (me > 0) perMcal[n.key] = (x * 10) / (me / 1000);
    if (dmf > 0) dm[n.key] = x / dmf;
  }
  return {
    me,
    meNrc,
    meSource: f.knownMe && f.knownMe > 0 ? "fabricant" : "NRC 2006",
    moisture,
    moistureEstimated,
    missing: (["cendres", "cellulose"] as const).filter((k) => !v[k]),
    ena,
    dm,
    perMcal,
    caP: v.calcium && v.phosphore ? v.calcium / v.phosphore : undefined,
    w6w3: v.omega6 && v.omega3 ? v.omega6 / v.omega3 : undefined,
    rpp: v.proteines && v.phosphore ? v.proteines / v.phosphore : undefined,
    kcalPer100g: me / 10,
  };
}

/** Avertissement à afficher quand l'énergie retenue est calculée sans les cendres ou la cellulose. */
export function energyWarning(a: FoodAnalysis): string | undefined {
  if (a.meSource === "fabricant" || !a.missing.length) return undefined;
  const what = a.missing.length === 2 ? "Les cendres et la cellulose manquent" : a.missing[0] === "cendres" ? "Les cendres manquent" : "La cellulose manque";
  return `${what} : l'énergie calculée est trop haute, et la ration conseillée sera trop petite. Complétez avec l'étiquette ou demandez au fabricant.`;
}

/* ---------------- Besoin énergétique ---------------- */

/** Coefficient de croissance du chiot (méthode approchée : 110 × P^0,75 × k) selon l'âge et le poids adulte. */
const PUPPY_K: { age: [number, number]; k: number[] }[] = [
  { age: [2, 3], k: [1.9, 1.9, 2.0, 2.0, 2.1] },
  { age: [3, 4], k: [1.7, 1.7, 1.8, 1.8, 1.9] },
  { age: [4, 6], k: [1.5, 1.5, 1.6, 1.6, 1.7] },
  { age: [6, 9], k: [1.3, 1.4, 1.4, 1.5, 1.5] },
  { age: [9, 13], k: [1.1, 1.2, 1.2, 1.3, 1.3] },
  { age: [13, 16], k: [1.0, 1.0, 1.0, 1.1, 1.2] },
  { age: [16, 20], k: [1.0, 1.0, 1.0, 1.0, 1.1] },
];
const puppyClass = (adult: number) => (adult < 7 ? 0 : adult < 15 ? 1 : adult < 27.5 ? 2 : adult < 47.5 ? 3 : 4);
/** Âge de fin de croissance attendu (mois) selon le poids adulte. */
export const growthEndMonths = (adult: number) => [11, 12, 13, 15, 19][puppyClass(adult)];

export interface EnergyResult {
  /** Besoin retenu, kcal d'énergie métabolisable par jour. */
  energy: number;
  method: string;
  /** Poids utilisé pour le calcul. */
  weightUsed: number;
  /** Besoin d'entretien de référence (110 × P^0,75 chez le chien, 100 × P^0,67 chez le chat). */
  reference: number;
  /** Rapport besoin / référence : sert à ajuster les besoins en nutriments (g/Mcal). */
  kFinal: number;
  factors: { label: string; k: number }[];
  /** Autre estimation affichée pour comparaison (croissance). */
  alternative?: { label: string; energy: number };
  notes: string[];
}

export function energyNeed(p: NutritionProfile): EnergyResult {
  const notes: string[] = [];
  const factors: { label: string; k: number }[] = [];
  const dog = p.species === "chien";
  const target = p.targetWeight && p.targetWeight > 0 ? p.targetWeight : p.bcs > 5 ? leanWeight(p.weight, p.bcs) : p.weight;
  const breedK = kOf(dog ? DOG_BREEDS : CAT_BREEDS, p.breed);
  if (breedK !== 1) factors.push({ label: "Race", k: breedK });

  if (p.stage === "croissance") {
    const P = p.weight;
    const ref = dog ? 110 * P ** 0.75 : 100 * P ** 0.67;
    const ster = p.sterilised ? 0.8 : 1;
    if (ster !== 1) factors.push({ label: "Stérilisé", k: ster });
    const kk = breedK * ster;
    if (dog) {
      let approx: number | undefined;
      if (p.ageMonths && p.adultWeight) {
        const row = PUPPY_K.find((r) => p.ageMonths! >= r.age[0] && p.ageMonths! < r.age[1]) ?? (p.ageMonths! < 2 ? PUPPY_K[0] : PUPPY_K[PUPPY_K.length - 1]);
        approx = 110 * P ** 0.75 * row.k[puppyClass(p.adultWeight)] * kk;
      }
      if (p.adultWeight && p.adultWeight > P) {
        const klein = (1.063 - 0.565 * (P / p.adultWeight)) * 239 * P ** 0.75 * kk;
        if (p.ageMonths && p.ageMonths >= growthEndMonths(p.adultWeight)) notes.push("Âge de fin de croissance atteint pour ce gabarit : passez au profil adulte si le poids est stable.");
        return { energy: klein, method: "Chiot : équation de Klein, (1,063 − 0,565 × P/Padulte) × 239 × P^0,75", weightUsed: P, reference: ref, kFinal: klein / ref, factors, alternative: approx ? { label: "Méthode approchée (110 × P^0,75 × k croissance)", energy: approx } : undefined, notes };
      }
      if (approx) return { energy: approx, method: "Chiot : 110 × P^0,75 × k croissance (âge, gabarit adulte)", weightUsed: P, reference: ref, kFinal: approx / ref, factors, notes };
      notes.push("Indiquez le poids adulte attendu (et l'âge) pour un calcul précis.");
      const e = 2 * ref * kk;
      return { energy: e, method: "Chiot : 2 × 110 × P^0,75 (à préciser)", weightUsed: P, reference: ref, kFinal: e / ref, factors, notes };
    }
    // chaton
    if (p.adultWeight && p.adultWeight > P) {
      const e = 100 * P ** 0.67 * 6.732 * (Math.exp(-0.189 * (P / p.adultWeight)) - 0.66) * kk;
      return { energy: e, method: "Chaton : NRC 2006, 100 × P^0,67 × 6,732 × (e^(−0,189 × P/Padulte) − 0,66)", weightUsed: P, reference: ref, kFinal: e / ref, factors, notes };
    }
    const m = p.ageMonths ?? 3;
    const mult = m < 4 ? 2.25 : m < 9 ? 1.875 : 1.5;
    notes.push("Poids adulte attendu inconnu : multiple du besoin d'entretien selon l'âge (FEDIAF).");
    const e = ref * mult * kk;
    return { energy: e, method: `Chaton : ${mult.toLocaleString("fr-FR")} × 100 × P^0,67 (FEDIAF, selon l'âge)`, weightUsed: P, reference: ref, kFinal: e / ref, factors, notes };
  }

  if (p.stage === "gestation" || p.stage === "lactation") {
    const P = p.weight;
    const ref = dog ? 110 * P ** 0.75 : 100 * P ** 0.67;
    const w = Math.max(1, p.week ?? 1);
    const n = Math.max(1, p.litter ?? (dog ? 5 : 4));
    let e: number, method: string;
    if (dog && p.stage === "gestation") {
      e = 132 * P ** 0.75 + (w >= 5 ? 26 * P : 0);
      method = w >= 5 ? "Chienne gestante (semaines 5 à 9) : 132 × P^0,75 + 26 × P" : "Chienne gestante (semaines 1 à 4) : 132 × P^0,75";
    } else if (dog) {
      const L = [0.75, 0.95, 1.1, 1.2][Math.min(3, w - 1)];
      e = 145 * P ** 0.75 + (n <= 4 ? 24 * n : 96 + 12 * n) * P * L;
      method = `Chienne allaitante : 145 × P^0,75 + ${n <= 4 ? `24 × ${n}` : `(96 + 12 × ${n})`} × P × ${L.toLocaleString("fr-FR")}`;
      if (n > 4) notes.push("Grande portée : alimentation à volonté conseillée (FEDIAF).");
    } else if (p.stage === "gestation") {
      e = 140 * P ** 0.67;
      method = "Chatte gestante : 140 × P^0,67";
    } else {
      const c = n < 3 ? 18 : n <= 4 ? 60 : 70;
      const L = w <= 2 ? 0.9 : w <= 4 ? 1.2 : w === 5 ? 1.1 : w === 6 ? 1.0 : 0.8;
      e = 100 * P ** 0.67 + c * P * L;
      method = `Chatte allaitante : 100 × P^0,67 + ${c} × P × ${L.toLocaleString("fr-FR")}`;
    }
    const kk = breedK;
    return { energy: e * kk, method: method + " (FEDIAF 2020)", weightUsed: P, reference: ref, kFinal: (e * kk) / ref, factors, notes };
  }

  // Adulte et senior : calcul sur le poids optimal
  const P = target;
  if (Math.abs(target - p.weight) / p.weight > 0.05) notes.push(`Calcul sur le poids optimal visé (${target.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg), pas sur le poids actuel.`);
  if (dog) {
    const ref = 110 * P ** 0.75;
    if (p.sterilised) factors.push({ label: "Stérilisé", k: 0.8 });
    if (p.stage === "senior") factors.push({ label: "Senior", k: 0.9 });
    const act = kOf(DOG_ACTIVITY, p.activity);
    if (act !== 1) factors.push({ label: "Activité", k: act });
    if (p.weightLoss) factors.push({ label: "Programme d'amaigrissement", k: 0.8 });
    const k = factors.reduce((t, f) => t * f.k, 1);
    let e = ref * k;
    const rest = 70 * P ** 0.75;
    if (e < rest) {
      notes.push("Le besoin corrigé passait sous le besoin au repos (70 × P^0,75) : le besoin au repos est retenu.");
      e = rest;
    }
    return { energy: e, method: "Chien adulte : 110 × P^0,75 × k (FEDIAF 2020)", weightUsed: P, reference: ref, kFinal: e / ref, factors, notes };
  }
  const ref = 100 * P ** 0.67;
  if (p.sterilised) factors.push({ label: "Stérilisé", k: 0.9 });
  const act = kOf(CAT_ACTIVITY, p.activity);
  if (act !== 1) factors.push({ label: "Activité", k: act });
  if (p.weightLoss) factors.push({ label: "Programme d'amaigrissement", k: 0.8 });
  const k = factors.reduce((t, f) => t * f.k, 1);
  let e = 77.6 * P ** 0.71 * k;
  const rest = 50 * P ** 0.67;
  if (e < rest) {
    notes.push("Le besoin corrigé passait sous le besoin au repos (50 × P^0,67) : le besoin au repos est retenu.");
    e = rest;
  }
  return { energy: e, method: "Chat adulte : 77,6 × P^0,71 × k (NRC 2006)", weightUsed: P, reference: ref, kFinal: e / ref, factors, notes };
}

/* ---------------- Besoins en nutriments (g par Mcal) ---------------- */

export interface NeedRow {
  key: PetFoodNutrient | "caP";
  label: string;
  min?: number;
  max?: number;
  unit: string;
}

type Base = Partial<Record<PetFoodNutrient | "caP", [number | undefined, number | undefined]>>;
/** FEDIAF 2020, pour 1 000 kcal d'EM (chien : besoin d'entretien de 110 kcal/kg^0,75 ; chat : 100 kcal/kg^0,67). */
const DOG_ADULT: Base = { proteines: [45, undefined], matieres_grasses: [13.75, 82.5], calcium: [1.25, 6.25], phosphore: [1.0, 4.0], sodium: [0.25, undefined], omega6: [3.27, undefined], caP: [1, 2] };
const DOG_SENIOR: Base = { ...DOG_ADULT, phosphore: [1.0, 2.0] };
const DOG_GROWTH_1: Base = { proteines: [62.5, 125], matieres_grasses: [21.25, 82.5], calcium: [2.5, 4.0], phosphore: [2.25, undefined], sodium: [0.55, undefined], omega6: [3.25, 16.25], epa_dha: [0.13, undefined], caP: [1, 1.6] };
const DOG_GROWTH_2: Base = { proteines: [50, 125], matieres_grasses: [21.25, 82.5], calcium: [2.0, 4.5], phosphore: [1.75, undefined], sodium: [0.55, undefined], omega6: [3.25, undefined], epa_dha: [0.13, undefined], caP: [1, 1.8] };
const CAT_ADULT: Base = { proteines: [62.5, undefined], matieres_grasses: [22.5, 82.5], calcium: [1.0, undefined], phosphore: [0.64, undefined], sodium: [0.19, undefined], omega6: [1.25, undefined], caP: [1, 2] };
const CAT_GROWTH: Base = { proteines: [70, undefined], matieres_grasses: [22.5, 82.5], calcium: [2.5, undefined], phosphore: [2.1, undefined], sodium: [0.4, undefined], omega6: [1.38, undefined], epa_dha: [0.03, undefined], caP: [1, 1.5] };
const CAT_REPRO: Base = { ...CAT_GROWTH, proteines: [75, undefined], caP: [1, 2] };

const LABELS: Record<string, string> = { proteines: "Protéines", matieres_grasses: "Matières grasses", calcium: "Calcium", phosphore: "Phosphore", sodium: "Sodium", omega6: "Oméga 6 (acide linoléique)", epa_dha: "EPA + DHA", caP: "Rapport Ca/P" };

/**
 * Besoins en g/Mcal pour ce profil. Chez l'adulte, plus l'apport d'énergie est restreint (stérilisé, sédentaire,
 * amaigrissement), plus l'aliment doit être concentré : les valeurs de référence sont divisées par k = besoin / référence.
 */
export function nutrientNeeds(p: NutritionProfile, e: EnergyResult): { rows: NeedRow[]; basis: string } {
  const dog = p.species === "chien";
  let base: Base, divide = 1, basis: string;
  if (p.stage === "croissance") {
    const early = (p.ageMonths ?? 6) < 3.25;
    base = dog ? (early ? DOG_GROWTH_1 : DOG_GROWTH_2) : CAT_GROWTH;
    basis = dog ? (early ? "Chiot de moins de 14 semaines (FEDIAF)" : "Chiot de 14 semaines et plus (FEDIAF)") : "Chaton (FEDIAF)";
    if (dog && !early && (p.adultWeight ?? 0) > 25) basis += " · grande race : visez un calcium d'au plus 3 g/Mcal";
  } else if (p.stage === "gestation" || p.stage === "lactation") {
    base = dog ? DOG_GROWTH_1 : CAT_REPRO;
    basis = "Reproduction (FEDIAF)";
  } else {
    base = dog ? (p.stage === "senior" ? DOG_SENIOR : DOG_ADULT) : CAT_ADULT;
    divide = Math.min(1, e.kFinal);
    basis = `${dog ? "Chien" : "Chat"} ${p.stage === "senior" ? "senior" : "adulte"} (FEDIAF), ajusté à la restriction énergétique (k = ${e.kFinal.toLocaleString("fr-FR", { maximumFractionDigits: 2 })})`;
  }
  const rows: NeedRow[] = Object.entries(base).map(([key, [min, max]]) => ({
    key: key as NeedRow["key"],
    label: LABELS[key] ?? key,
    min: min === undefined ? undefined : key === "caP" ? min : min / divide,
    max: max === undefined ? undefined : key === "caP" ? max : max / divide,
    unit: key === "caP" ? "" : "g/Mcal",
  }));
  return { rows, basis };
}

export type Check = "ok" | "low" | "high" | "unknown";
export function checkNeed(row: NeedRow, a: FoodAnalysis): { value?: number; status: Check } {
  const value = row.key === "caP" ? a.caP : a.perMcal[row.key as PetFoodNutrient];
  if (value === undefined) return { status: "unknown" };
  if (row.min !== undefined && value < row.min * 0.98) return { value, status: "low" };
  if (row.max !== undefined && value > row.max * 1.02) return { value, status: "high" };
  return { value, status: "ok" };
}

/* ---------------- Densité énergétique conseillée ---------------- */

/** Énergie métabolisable conseillée (kcal/kg) pour un aliment sec ou humide, selon le profil. */
export function recommendedMe(p: NutritionProfile, form: PetFood["form"]): { min?: number; max?: number; label: string } | undefined {
  const over = p.weightLoss || p.bcs >= 7;
  const risk = p.overweightRisk || p.bcs === 6;
  if (form === "humide") {
    if (over) return { max: 800, label: "Surpoids : aliment humide de moins de 800 kcal/kg" };
    if (p.sterilised || risk) return { min: 800, max: 1000, label: "Stérilisé ou à risque : 800 à 1 000 kcal/kg" };
    return undefined;
  }
  if (form !== "sec") return undefined;
  if (p.stage === "croissance") {
    if (p.species === "chat") return { min: 3800, max: 4100, label: "Chaton : 3 800 à 4 100 kcal/kg" };
    return (p.adultWeight ?? 10) > 25 ? { min: 3600, max: 3800, label: "Chiot de grande race : 3 600 à 3 800 kcal/kg" } : { min: 3900, max: 4100, label: "Chiot de petite ou moyenne race : 3 900 à 4 100 kcal/kg" };
  }
  if (p.stage === "gestation" || p.stage === "lactation") return { min: 3800, max: 4300, label: "Reproduction : aliment dense, de type croissance" };
  if (over) return { max: 3200, label: "Surpoids : moins de 3 200 kcal/kg" };
  if (p.sterilised && risk) return { min: 3200, max: 3400, label: "Stérilisé et à risque de surpoids : 3 200 à 3 400 kcal/kg" };
  if (p.sterilised || risk) return { min: 3300, max: 3600, label: "Stérilisé ou à risque de surpoids : 3 300 à 3 600 kcal/kg" };
  return { min: 3600, max: 3800, label: "Adulte entier : 3 600 à 3 800 kcal/kg" };
}

/* ---------------- Quantités ---------------- */

/** Grammes par jour d'un aliment pour couvrir un besoin (kcal/j). */
export const gramsFor = (energy: number, me: number) => (me > 0 ? (energy * 1000) / me : 0);

/** Ration mixte : quantité du premier aliment quand le second est donné en quantité fixe. */
export function mixedRation(energy: number, me1: number, me2: number, grams2: number) {
  const fromSecond = (grams2 * me2) / 1000;
  return { grams1: Math.max(0, gramsFor(energy - fromSecond, me1)), kcal2: fromSecond };
}

/** Arrondi conseillé pour le propriétaire : 5 g sous 100 g, 10 g au-delà. */
export const roundGrams = (g: number) => (g < 100 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10);

/* ---------------- Aliments conseillés ---------------- */

export interface Suggestion {
  food: PetFood;
  a: FoodAnalysis;
  score: number;
  grams: number;
  costPerDay?: number;
  pros: string[];
  cons: string[];
}

function stageFit(p: NutritionProfile, f: PetFood): { ok: boolean; note?: string } {
  const s = new Set(f.stages);
  if (s.has("dietetique")) return { ok: true, note: "aliment diététique : sur indication médicale" };
  if (p.stage === "croissance") return s.has("croissance") ? { ok: true } : { ok: false, note: "pas un aliment de croissance" };
  if (p.stage === "gestation" || p.stage === "lactation") return s.has("reproduction") || s.has("croissance") ? { ok: true } : { ok: false, note: "pas adapté à la reproduction" };
  if (s.has("croissance") && !s.has("adulte")) return { ok: false, note: "aliment de croissance, trop riche pour un adulte" };
  if (p.stage === "senior" && s.has("senior")) return { ok: true };
  if ((p.weightLoss || p.bcs >= 7) && s.has("light")) return { ok: true };
  if (p.sterilised && s.has("sterilise")) return { ok: true };
  return s.has("adulte") || s.has("sterilise") || s.has("light") || s.has("senior") ? { ok: true } : { ok: false, note: "gamme non indiquée" };
}

export function suggestFoods(p: NutritionProfile, energy: EnergyResult, foods: PetFood[]): Suggestion[] {
  const needs = nutrientNeeds(p, energy).rows;
  return foods
    .filter((f) => f.active && f.species === p.species && f.form !== "menager")
    .map((food) => {
      const a = analyzeFood(food);
      const pros: string[] = [], cons: string[] = [];
      let score = 100;
      const st = stageFit(p, food);
      if (!st.ok) { score -= 40; cons.push(st.note ?? "gamme différente"); } else if (st.note) { score -= 5; cons.push(st.note); } else pros.push("gamme adaptée au profil");
      const r = recommendedMe(p, food.form);
      if (r) {
        const inRange = (r.min === undefined || a.me >= r.min) && (r.max === undefined || a.me <= r.max);
        if (inRange) pros.push(`densité énergétique conseillée (${Math.round(a.me)} kcal/kg)`);
        else { score -= 20; cons.push(`${Math.round(a.me)} kcal/kg : ${r.label.toLowerCase()}`); }
      }
      for (const row of needs) {
        const c = checkNeed(row, a);
        const f1 = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: row.key === "caP" ? 2 : 1 });
        if (c.status === "low") { score -= row.key === "proteines" ? 25 : 12; cons.push(`${row.label} : ${f1(c.value!)}${row.unit ? ` ${row.unit}` : ""}, minimum ${f1(row.min!)}`); }
        else if (c.status === "high") { score -= 12; cons.push(`${row.label} : ${f1(c.value!)}${row.unit ? ` ${row.unit}` : ""}, maximum ${f1(row.max!)}`); }
        else if (c.status === "ok" && row.key === "proteines") pros.push(`protéines suffisantes (${Math.round(c.value!)} g/Mcal)`);
      }
      if (a.moistureEstimated) cons.push("humidité non renseignée (estimée)");
      const grams = gramsFor(energy.energy, a.me);
      const costPerDay = food.packKg && food.packPrice ? (food.packPrice / food.packKg) * (grams / 1000) : undefined;
      return { food, a, score: Math.max(0, Math.min(100, score)), grams, costPerDay, pros, cons };
    })
    .sort((x, y) => y.score - x.score || (x.costPerDay ?? 1e9) - (y.costPerDay ?? 1e9));
}

/* ---------------- Conseil écrit au propriétaire ---------------- */

export function rationText(o: { animal: string; species: "chien" | "chat"; weight: number; target: number; energy: number; foods: { name: string; grams: number; kcalPer100g: number }[]; meals: number; clinic?: string; transition?: boolean }): string {
  const lines = o.foods.map((f) => `• ${f.name} : ${roundGrams(f.grams)} g par jour${o.meals > 1 ? `, soit environ ${roundGrams(f.grams / o.meals)} g par repas` : ""} (${Math.round(f.kcalPer100g)} kcal pour 100 g)`);
  return [
    `Ration conseillée pour ${o.animal}`,
    `Poids actuel : ${o.weight.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg${Math.abs(o.target - o.weight) > 0.05 * o.weight ? ` · poids visé : ${o.target.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg` : ""}`,
    `Besoin quotidien : environ ${Math.round(o.energy)} kcal`,
    "",
    ...lines,
    `En ${o.meals} repas par jour.`,
    "",
    "Pesez la ration avec une balance de cuisine plutôt qu'au verre doseur.",
    "Friandises et restes de table comptent : au plus 10 % de la ration.",
    "Eau fraîche à volonté.",
    o.transition !== false ? "Changement d'aliment : transition progressive sur 7 jours au moins (un quart, puis la moitié, puis les trois quarts du nouvel aliment)." : "",
    `Pesée de contrôle dans 3 à 4 semaines${o.species === "chien" ? "" : ""} : la ration sera ajustée selon le poids et l'état corporel.`,
    o.clinic ? `\n${o.clinic}` : "",
  ].filter((x) => x !== "").join("\n");
}

/* ---------------- Résumé de composition et conseil d'usage d'un aliment ---------------- */

const pct = (x: number) => `${x.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

/** Composition de l'étiquette en une ligne (« protéines 25 % · matières grasses 14 % … »). */
export function compositionLine(f: Pick<PetFood, "values">, keys: PetFoodNutrient[] = ["proteines", "matieres_grasses", "cellulose", "cendres", "humidite", "calcium", "phosphore"]): string {
  return keys
    .filter((k) => f.values[k] !== undefined)
    .map((k) => `${FOOD_NUTRIENTS.find((n) => n.key === k)!.label.toLowerCase()} ${pct(f.values[k]!)}`)
    .join(" · ");
}

/** Conseil d'usage d'un aliment, à joindre à une ordonnance ou aux conseils d'une consultation. */
export function foodAdviceText(o: { food: PetFood; grams: number; meals: number; duration?: string; transition?: boolean; extra?: string; animal?: string; packKg?: number; from?: string }): { title: string; body: string } {
  const a = analyzeFood(o.food);
  const name = `${o.food.brand} ${o.food.name}`.trim();
  const g = roundGrams(o.grams);
  const kcal = Math.round((o.grams * a.me) / 1000);
  const lines = [
    `Aliment conseillé${o.animal ? ` pour ${o.animal}` : ""} : ${name}${o.food.sizes ? ` (${o.food.sizes})` : ""}.`,
    `Quantité : ${g} g par jour${o.meals > 1 ? `, en ${o.meals} repas d'environ ${roundGrams(o.grams / o.meals)} g` : ", en un repas"} (environ ${kcal} kcal par jour).`,
    o.duration?.trim() ? `Durée : ${o.duration.trim()}.` : "",
    (o.packKg ?? o.food.packKg) && o.from ? repurchaseSentence(o.grams, (o.packKg ?? o.food.packKg)!, o.from) : "",
    `Composition (étiquette) : ${compositionLine(o.food)}. Énergie : ${Math.round(a.kcalPer100g)} kcal pour 100 g.`,
    o.transition !== false ? "Changement d'aliment : mélangez à l'ancien sur 7 jours (un quart, puis la moitié, puis les trois quarts du nouvel aliment)." : "",
    "Pesez la ration avec une balance de cuisine. Pas de restes de table en plus.",
    "Eau fraîche à volonté.",
    o.food.form === "humide" ? "Boîte entamée : au réfrigérateur, couverte, 2 jours au plus." : "Gardez le sac bien fermé, au sec et à l'abri de la chaleur.",
    o.extra?.trim() ?? "",
  ];
  return { title: `Alimentation : ${name}`, body: lines.filter(Boolean).join("\n") };
}
