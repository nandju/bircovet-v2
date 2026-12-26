/** Alimentation du chien et du chat : base des aliments, rations enregistrées dans le dossier de l'animal, note d'état corporel. */
import { addDays, uid } from "../format";
import { PET_FOOD_EXAMPLES } from "../petFoodExamples";
import { analyzeFood, FOOD_NUTRIENTS } from "../petNutrition";
import type { HomeItem, NutritionPlan, NutritionProfile, PetFood } from "../types";
import { audit, fail, must, produce, type Service } from "./core";

export type PetFoodInput = Omit<PetFood, "id" | "active" | "authorId" | "updatedAt" | "example"> & { id?: string };

function cleanFood(input: PetFoodInput): PetFoodInput {
  const name = input.name.trim();
  if (!name) fail("Donnez le nom de l'aliment.");
  if (input.species !== "chien" && input.species !== "chat") fail("Espèce : chien ou chat.");
  if (!input.stages.length) fail("Cochez au moins une gamme (croissance, adulte, stérilisé…).");
  const values: PetFood["values"] = {};
  for (const n of FOOD_NUTRIENTS) {
    const v = input.values[n.key];
    if (v === undefined || v === null || Number.isNaN(v)) continue;
    if (v < 0 || v > 100) fail(`${n.label} : une valeur en % entre 0 et 100.`);
    values[n.key] = v;
  }
  if (values.proteines === undefined || values.matieres_grasses === undefined) fail("Protéines et matières grasses sont indispensables pour calculer l'énergie.");
  const sum = (values.proteines ?? 0) + (values.matieres_grasses ?? 0) + (values.cellulose ?? 0) + (values.cendres ?? 0) + (values.humidite ?? 0);
  if (sum > 100.5) fail("La somme protéines + matières grasses + cellulose + cendres + humidité dépasse 100 % : vérifiez les valeurs.");
  if (values.calcium !== undefined && values.calcium > 5) fail("Calcium au-dessus de 5 % : vérifiez la valeur (en % du produit).");
  if (input.knownMe !== undefined && input.knownMe !== null && !Number.isNaN(input.knownMe) && input.knownMe !== 0 && (input.knownMe < 300 || input.knownMe > 6500)) fail("Énergie annoncée : en kcal par kg (entre 300 et 6 500).");
  const me = analyzeFood({ species: input.species, form: input.form, values, knownMe: input.knownMe }).me;
  if (!(me > 0)) fail("Énergie calculée nulle : vérifiez la composition.");
  return {
    ...input,
    name,
    brand: input.brand.trim(),
    values,
    knownMe: input.knownMe && input.knownMe > 0 ? Math.round(input.knownMe) : undefined,
    packKg: input.packKg && input.packKg > 0 ? input.packKg : undefined,
    packPrice: input.packPrice && input.packPrice > 0 ? Math.round(input.packPrice) : undefined,
    note: input.note?.trim() || undefined,
    source: input.source?.trim() || undefined,
    sizes: input.sizes?.trim() || undefined,
  };
}

export const savePetFood: Service<PetFoodInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const f = cleanFood(input);
    if (f.productId) must(d.products.find((p) => p.id === f.productId), "Article du stock introuvable.");
    d.petFoods ??= [];
    if (f.id) {
      const x = must(d.petFoods.find((p) => p.id === f.id), "Aliment introuvable.");
      Object.assign(x, { ...f, id: x.id, updatedAt: ctx.now, authorId: ctx.user.id, example: false });
      audit(d, ctx, { module: "consultations", action: "update", target: `Aliment modifié : ${f.brand} ${f.name}` });
      return { data: x.id, message: "Aliment enregistré." };
    }
    if (d.petFoods.some((p) => p.active && p.species === f.species && p.name.toLowerCase() === f.name.toLowerCase() && p.brand.toLowerCase() === f.brand.toLowerCase())) fail("Cet aliment est déjà dans la base.");
    const x: PetFood = { ...f, id: uid("pf"), active: true, authorId: ctx.user.id, updatedAt: ctx.now };
    d.petFoods.unshift(x);
    audit(d, ctx, { module: "consultations", action: "create", target: `Aliment ajouté : ${f.brand} ${f.name}` });
    return { data: x.id, message: "Aliment ajouté à la base." };
  });

export const setPetFoodActive: Service<{ id: string; active: boolean }> = (db, ctx, { id, active }) =>
  produce(db, (d) => {
    const x = must((d.petFoods ?? []).find((p) => p.id === id), "Aliment introuvable.");
    x.active = active;
    x.updatedAt = ctx.now;
    audit(d, ctx, { module: "consultations", action: "update", target: `Aliment ${active ? "rétabli" : "archivé"} : ${x.brand} ${x.name}` });
    return { message: active ? "Aliment rétabli." : "Aliment archivé." };
  });

export const loadPetFoodExamples: Service<void, number> = (db, ctx) =>
  produce(db, (d) => {
    d.petFoods ??= [];
    const have = new Set(d.petFoods.map((p) => `${p.species}|${p.brand}|${p.name}`.toLowerCase()));
    const add = PET_FOOD_EXAMPLES.filter((e) => !have.has(`${e.species}|${e.brand}|${e.name}`.toLowerCase()));
    if (!add.length) fail("Les exemples sont déjà dans la base.");
    d.petFoods.push(...add.map((e) => ({ ...e, id: uid("pf"), active: true, authorId: ctx.user.id, updatedAt: ctx.now, example: true })));
    audit(d, ctx, { module: "consultations", action: "create", target: `Aliments d'exemple chargés : ${add.length}` });
    return { data: add.length, message: `${add.length} aliment(s) d'exemple ajouté(s) : vérifiez les valeurs sur l'emballage.` };
  });

export interface PlanInput {
  patientId: string;
  consultationId?: string;
  profile: NutritionProfile;
  energy: number;
  method: string;
  foods: NutritionPlan["foods"];
  meals: number;
  note?: string;
  /** Conditionnement acheté par le propriétaire. */
  pack?: { kg: number; productId?: string };
  /** v116 : détail d'une ration ménagère. */
  home?: HomeItem[];
  /** Créer une tâche de rappel de rachat dans la relation client (quelques jours avant la fin du sac). */
  remind?: boolean;
}

export const saveNutritionPlan: Service<PlanInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const pt = must(d.patients.find((p) => p.id === input.patientId), "Animal introuvable.");
    const sp = pt.species.toLowerCase();
    if (!sp.startsWith("chien") && !sp.startsWith("chat")) fail("Le calcul de ration concerne les chiens et les chats.");
    if (!(input.energy > 0) || input.energy > 20000) fail("Besoin énergétique invalide.");
    const foods = input.foods.filter((f) => f.grams > 0);
    if (!foods.length) fail("Choisissez au moins un aliment.");
    if (!(input.meals >= 1 && input.meals <= 6)) fail("Nombre de repas : entre 1 et 6.");
    if (!(input.profile.weight > 0)) fail("Poids de l'animal requis.");
    d.nutritionPlans ??= [];
    const plan: NutritionPlan = { id: uid("npl"), patientId: pt.id, consultationId: input.consultationId, date: ctx.now, byId: ctx.user.id, profile: input.profile, energy: Math.round(input.energy), method: input.method, foods: foods.map((f) => ({ ...f, grams: Math.round(f.grams), me: Math.round(f.me) })), meals: input.meals, note: input.note?.trim() || undefined };
    if (input.home?.length) plan.home = input.home.filter((i) => i.grams > 0 && i.name.trim()).slice(0, 40);
    if (input.pack) {
      if (!(input.pack.kg > 0 && input.pack.kg <= 50)) fail("Conditionnement : un poids de sac entre 0,1 et 50 kg.");
      plan.pack = { kg: input.pack.kg, productId: input.pack.productId || undefined };
    }
    let reminder = "";
    if (input.remind) {
      if (!plan.pack) fail("Choisissez le conditionnement pour programmer le rappel de rachat.");
      const days = Math.floor((plan.pack.kg * 1000) / plan.foods[0]!.grams);
      const due = addDays(ctx.now.slice(0, 10), Math.max(0, days - 3));
      const id = uid("tsk");
      d.tasks.unshift({
        id,
        title: `Rachat de croquettes — ${pt.name}`,
        description: `${plan.foods[0]!.name}, sac de ${plan.pack.kg.toLocaleString("fr-FR")} kg : environ ${days} jours à ${plan.foods[0]!.grams} g par jour. Proposer le rachat au propriétaire.`,
        assigneeId: ctx.user.id,
        priority: "normale",
        dueDate: due,
        status: "a_faire",
        category: "rappel",
        clientId: pt.ownerId,
        patientId: pt.id,
        result: "",
        history: [{ date: ctx.now, userId: ctx.user.id, action: "Tâche créée depuis le calcul de ration" }],
      });
      plan.reminderTaskId = id;
      reminder = ` Rappel de rachat programmé le ${due.split("-").reverse().join("/")}.`;
    }
    d.nutritionPlans.unshift(plan);
    audit(d, ctx, { module: "patients", action: "update", target: `Ration enregistrée : ${pt.code} — ${pt.name} (${plan.energy} kcal/j)` });
    return { data: plan.id, message: `Ration enregistrée dans le dossier de l'animal.${reminder}` };
  });

export const removeNutritionPlan: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const i = (d.nutritionPlans ?? []).findIndex((p) => p.id === id);
    if (i < 0) fail("Ration introuvable.");
    const [plan] = d.nutritionPlans!.splice(i, 1);
    if (plan.byId !== ctx.user.id && ctx.user.roleId !== "dg") fail("Seul l'auteur de la ration ou le DG peut la retirer.");
    audit(d, ctx, { module: "patients", action: "delete", target: `Ration retirée du dossier (${plan.energy} kcal/j)` });
    return { message: "Ration retirée." };
  });
