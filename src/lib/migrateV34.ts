/**
 * Schéma v34 : alimentation du chien et du chat (base des aliments, rations enregistrées dans le dossier),
 * note d'état corporel avec la pesée. Base existante : listes vides. Démonstration : aliments d'exemple.
 */
import { uid } from "./format";
import { PET_FOOD_EXAMPLES } from "./petFoodExamples";
import type { DemoDB } from "./types";

export function migrateToV34(db: DemoDB, now: string, demo = false): DemoDB {
  const d: DemoDB = { ...db, schemaVersion: 34, petFoods: db.petFoods ?? [], nutritionPlans: db.nutritionPlans ?? [] };
  if (!demo || d.petFoods!.length) return d;
  const author = d.users.find((u) => u.roleId === "dg")?.id ?? d.users[0]?.id ?? "";
  d.petFoods = PET_FOOD_EXAMPLES.map((e) => ({ ...e, id: uid("pf"), active: true, authorId: author, updatedAt: now, example: true }));
  // Démonstration : un chiot pesé régulièrement (courbe de croissance) et des notes d'état corporel chez un adulte.
  const day = now.slice(0, 10);
  const back = (weeks: number) => new Date(Date.parse(day) - weeks * 7 * 86_400_000).toISOString().slice(0, 10);
  const dogs = d.patients.filter((p) => p.species === "Chien" && p.vitalStatus === "vivant" && !p.archived);
  const model = dogs[0];
  if (model && !d.patients.some((p) => p.id === "pat-demo-chiot")) {
    const birth = back(21);
    const weights: [number, number][] = [[9, 2.6], [11, 3.3], [13, 4.0], [16, 5.0], [19, 5.9], [21, 6.4]];
    d.patients = [
      ...d.patients,
      {
        ...model,
        id: "pat-demo-chiot",
        code: "DEMO-PAT-CHIOT",
        name: "Pirate",
        breed: "Croisé (adulte attendu 12 à 14 kg)",
        sex: "male",
        birthDate: birth,
        birthDateEstimated: false,
        avatar: undefined,
        allergies: [],
        alerts: [],
        vitals: weights.map(([w, kg], i) => ({ id: `vit-chiot-${i}`, date: `${new Date(Date.parse(birth) + w * 7 * 86_400_000).toISOString().slice(0, 10)}T10:00`, weightKg: kg, authorId: author, bcs: 5 })),
        vaccinations: [],
        notes: [],
        photos: [],
        exams: [],
        createdAt: birth,
      },
    ];
  }
  const adult = dogs.find((p) => p.vitals.length >= 2);
  if (adult) {
    const v = adult.vitals;
    d.patients = d.patients.map((p) => (p.id === adult.id ? { ...p, vitals: v.map((x, i) => (i >= v.length - 2 ? { ...x, bcs: 7 } : x)) } : p));
  }
  return d;
}
