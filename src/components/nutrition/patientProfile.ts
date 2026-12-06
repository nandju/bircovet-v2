/** Profil nutritionnel de départ d'après la fiche de l'animal (sans composant, importable partout). */
import { growthKey, guessDogClass, percentileAt, weeksRange } from "@/lib/growthCurves";
import type { NutritionProfile, Patient } from "@/lib/types";

export const PATIENT_KEY = "cliva.nutrition.patient";

export const isDogOrCat = (p: Patient) => /^(chien|chat)/i.test(p.species);
export const speciesOf = (p: Patient): "chien" | "chat" => (/^chat/i.test(p.species) ? "chat" : "chien");
export const ageMonths = (birth: string, today: string) => Math.max(0, (Date.parse(today) - Date.parse(birth)) / (30.44 * 86_400_000));

/** Profil de départ d'après la fiche de l'animal et sa dernière pesée. */
export function profileFromPatient(p: Patient, today: string): NutritionProfile {
  const species = speciesOf(p);
  const v = [...p.vitals].reverse();
  const weight = v[0]?.weightKg ?? (species === "chat" ? 4 : 15);
  const bcs = v.find((x) => x.bcs)?.bcs ?? 5;
  const age = ageMonths(p.birthDate, today);
  const stage = age < 12 ? "croissance" : age >= (species === "chat" ? 120 : 84) ? "senior" : "adulte";
  let adultWeight: number | undefined;
  if (stage === "croissance" && v[0]) {
    // Poids adulte estimé : le jeune garde sa ligne de percentile (courbes WALTHAM / Royal Canin)
    const sex = p.sex.startsWith("femelle") ? "femelle" : "male";
    const weeks = (Date.parse(v[0].date) - Date.parse(p.birthDate)) / (7 * 86_400_000);
    const key = growthKey(species, sex, species === "chien" ? guessDogClass(sex, weeks, weight) : undefined);
    const now50 = percentileAt(key, "50", weeks);
    const end = weeksRange(key)[1];
    const end50 = percentileAt(key, "50", end);
    if (now50 && end50) adultWeight = Math.round(((weight * end50) / now50) * 2) / 2;
  }
  return { species, stage, sterilised: p.sex === "male_castre" || p.sex === "femelle_sterilisee", breed: "autre", activity: species === "chat" ? "interieur" : "normal", bcs, weight, ageMonths: Math.round(age * 10) / 10, adultWeight };
}

