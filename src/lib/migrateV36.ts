/**
 * Schéma v36 : rachat des croquettes (conditionnement choisi sur la ration, rappel de rachat)
 * et message prêt à envoyer « Rachat de croquettes ». Base existante : le modèle de message est ajouté.
 * Démonstration : le chiot de démonstration a une ration en cours avec un sac de 3 kg bientôt fini.
 */
import { addDays, uid } from "./format";
import type { DemoDB, MessageTemplate } from "./types";

export const REPURCHASE_TEMPLATE: MessageTemplate = {
  id: "tpl-rachat",
  name: "Rachat de croquettes",
  channel: "whatsapp",
  context: "compagnie",
  body: "Bonjour {client} 😊 D'après la ration de {patient}, le sac de {aliment} devrait se terminer vers le {date}. Voulez-vous que nous vous le préparions pour éviter de changer d'aliment au dernier moment ? {signature}",
};

export function migrateToV36(db: DemoDB, now: string, demo = false): DemoDB {
  const d: DemoDB = { ...db, schemaVersion: 36, templates: db.templates.some((t) => t.id === REPURCHASE_TEMPLATE.id) ? db.templates : [...db.templates, REPURCHASE_TEMPLATE] };
  if (!demo) return d;
  const pup = d.patients.find((p) => p.id === "pat-demo-chiot");
  const kib = (d.petFoods ?? []).find((f) => f.productId && f.species === "chien" && f.stages.includes("croissance"));
  if (!pup || !kib || (d.nutritionPlans ?? []).some((n) => n.patientId === pup.id)) return d;
  const author = d.users.find((u) => u.roleId === "dg")?.id ?? d.users[0]?.id ?? "";
  const date = `${addDays(now.slice(0, 10), -15)}T10:00`;
  const v = [...pup.vitals].reverse()[0];
  d.nutritionPlans = [
    {
      id: uid("npl"),
      patientId: pup.id,
      date,
      byId: author,
      profile: { species: "chien", stage: "croissance", sterilised: false, breed: "autre", activity: "normal", bcs: 5, weight: v?.weightKg ?? 6, ageMonths: 5, adultWeight: 13 },
      energy: 680,
      method: "Chiot : équation de Klein (démonstration)",
      foods: [{ foodId: kib.id, name: kib.name, me: kib.knownMe ?? 3950, grams: 170 }],
      meals: 3,
      pack: { kg: kib.packKg ?? 3, productId: kib.productId },
    },
    ...(d.nutritionPlans ?? []),
  ];
  return d;
}
