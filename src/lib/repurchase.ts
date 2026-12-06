/**
 * Rachat des croquettes : combien de temps dure un sac, quel conditionnement conseiller,
 * quand le propriétaire devra racheter, et ce qu'il faut prévoir en stock.
 *
 * Point de départ du cycle : le dernier achat de l'aliment par le client (factures),
 * sinon la date de la ration enregistrée. Un sac ouvert se garde de préférence 4 à 6 semaines
 * (les graisses s'oxydent, l'appétence baisse) : au-delà, Cliva conseille un sac plus petit.
 */
import { addDays, daysBetween } from "./format";
import { roundGrams } from "./petNutrition";
import type { DemoDB, NutritionPlan, Patient, PetFood } from "./types";

export const FRESH_DAYS = 42;
export const PACK_SIZES: Record<"chien" | "chat", number[]> = { chien: [1.5, 3, 7.5, 12, 15, 20], chat: [0.4, 1.5, 2, 4, 10] };

export interface PackOption {
  kg: number;
  days: number;
  /** Sacs par mois (30 jours) et par an. */
  perMonth: number;
  perYear: number;
  costPerMonth?: number;
  packPrice?: number;
  /** Le sac reste ouvert plus de 6 semaines. */
  tooLong: boolean;
  /** Conditionnement relevé sur la fiche de l'aliment. */
  current: boolean;
}

/** Durée de chaque conditionnement pour une quantité quotidienne. */
export function packOptions(gramsPerDay: number, species: "chien" | "chat", food?: Pick<PetFood, "packKg" | "packPrice">, extra: number[] = []): PackOption[] {
  if (!(gramsPerDay > 0)) return [];
  const perKg = food?.packKg && food.packPrice ? food.packPrice / food.packKg : undefined;
  const sizes = [...new Set([...PACK_SIZES[species], ...(food?.packKg ? [food.packKg] : []), ...extra.filter((x) => x > 0)])].sort((a, b) => a - b);
  return sizes.map((kg) => {
    const days = (kg * 1000) / gramsPerDay;
    return {
      kg,
      days,
      perMonth: 30 / days,
      perYear: 365 / days,
      costPerMonth: perKg ? (perKg * gramsPerDay * 30) / 1000 : undefined,
      packPrice: food?.packKg === kg ? food.packPrice : perKg ? Math.round(perKg * kg) : undefined,
      tooLong: days > FRESH_DAYS,
      current: food?.packKg === kg,
    };
  });
}

/** Conditionnement conseillé : le plus grand qui se finit en 6 semaines (le plus petit si aucun). */
export function recommendedPack(options: PackOption[]): PackOption | undefined {
  const ok = options.filter((o) => !o.tooLong);
  return ok.length ? ok[ok.length - 1] : options[0];
}

/** « environ 2 semaines et demie » : durée lisible pour le propriétaire. */
export function durationText(days: number): string {
  const d = Math.round(days);
  if (d < 14) return `${d} jour${d > 1 ? "s" : ""}`;
  if (d < 60) {
    const w = Math.round((days / 7) * 2) / 2;
    return `${d} jours (environ ${w.toLocaleString("fr-FR")} semaine${w >= 2 ? "s" : ""})`;
  }
  const m = Math.round((days / 30) * 2) / 2;
  return `${d} jours (environ ${m.toLocaleString("fr-FR")} mois)`;
}

/** Phrase pour le conseil remis au propriétaire. */
export function repurchaseSentence(gramsPerDay: number, packKg: number, from: string): string {
  const days = (packKg * 1000) / gramsPerDay;
  const kg = packKg.toLocaleString("fr-FR");
  return `Un sac de ${kg} kg dure environ ${durationText(days)} à ${roundGrams(gramsPerDay)} g par jour : prévoyez le rachat vers le ${new Date(addDays(from, Math.max(0, Math.floor(days) - 3))).toLocaleDateString("fr-FR")}${days > FRESH_DAYS ? ". Ce sac reste ouvert plus de 6 semaines : gardez-le bien fermé, dans une boîte hermétique, ou préférez un sac plus petit" : ""}.`;
}

export interface RepurchaseItem {
  patient: Patient;
  clientId: string;
  plan: NutritionPlan;
  foodName: string;
  food?: PetFood;
  productId?: string;
  gramsPerDay: number;
  packKg: number;
  /** Début du sac en cours et sa source. */
  start: string;
  source: "achat" | "ration";
  /** Nombre de sacs achetés ce jour-là. */
  packs: number;
  days: number;
  /** Date où le sac sera vide. */
  emptyOn: string;
  daysLeft: number;
}

/** Dernière ration de chaque animal vivant, avec son sac en cours. */
export function repurchaseItems(db: DemoDB, today: string): RepurchaseItem[] {
  const out: RepurchaseItem[] = [];
  const seen = new Set<string>();
  for (const plan of db.nutritionPlans ?? []) {
    if (seen.has(plan.patientId)) continue;
    seen.add(plan.patientId);
    const patient = db.patients.find((p) => p.id === plan.patientId);
    if (!patient || patient.vitalStatus !== "vivant" || patient.archived) continue;
    const main = plan.foods[0];
    if (!main || !(main.grams > 0)) continue;
    const food = (db.petFoods ?? []).find((f) => f.id === main.foodId);
    const productId = plan.pack?.productId ?? food?.productId;
    const product = productId ? db.products.find((p) => p.id === productId) : undefined;
    const packKg = plan.pack?.kg ?? food?.packKg ?? product?.nutrition?.packSize;
    if (!packKg) continue;
    // Dernier achat de cet article par le client (hors avoirs et factures annulées)
    let start = plan.date.slice(0, 10);
    let source: RepurchaseItem["source"] = "ration";
    let packs = 1;
    if (productId) {
      const buys = db.invoices
        .filter((i) => i.clientId === patient.ownerId && i.kind === "facture" && i.status !== "annulee" && i.status !== "brouillon" && i.lines.some((l) => l.productId === productId && l.qty > 0))
        .sort((a, b) => b.date.localeCompare(a.date));
      const last = buys[0];
      if (last && last.date.slice(0, 10) >= start) {
        start = last.date.slice(0, 10);
        source = "achat";
        packs = last.lines.filter((l) => l.productId === productId).reduce((t, l) => t + l.qty, 0);
      }
    }
    const days = ((packKg * packs) * 1000) / main.grams;
    const emptyOn = addDays(start, Math.floor(days));
    out.push({ patient, clientId: patient.ownerId, plan, foodName: main.name, food, productId, gramsPerDay: main.grams, packKg, start, source, packs, days, emptyOn, daysLeft: daysBetween(today, emptyOn) });
  }
  return out.sort((a, b) => a.emptyOn.localeCompare(b.emptyOn));
}

/** Sacs que les clients devraient racheter dans les `horizon` jours, comparés au stock disponible. */
export function repurchaseStockNeeds(db: DemoDB, items: RepurchaseItem[], horizon = 30) {
  const by = new Map<string, { productId: string; name: string; packs: number; clients: number }>();
  for (const it of items) {
    if (!it.productId || it.daysLeft > horizon) continue;
    const product = db.products.find((p) => p.id === it.productId);
    if (!product) continue;
    const per = (it.packKg * 1000) / it.gramsPerDay;
    // Sacs à prévoir sur la période : le prochain, puis un tous les `per` jours
    const n = 1 + Math.max(0, Math.floor((horizon - Math.max(0, it.daysLeft)) / per));
    const cur = by.get(it.productId) ?? { productId: it.productId, name: product.name, packs: 0, clients: 0 };
    cur.packs += n;
    cur.clients += 1;
    by.set(it.productId, cur);
  }
  return [...by.values()].map((x) => {
    const stock = db.lots.filter((l) => l.productId === x.productId && l.status !== "perime" && l.status !== "quarantaine").reduce((t, l) => t + l.qtyAvailable, 0);
    return { ...x, stock, short: Math.max(0, x.packs - stock) };
  });
}
