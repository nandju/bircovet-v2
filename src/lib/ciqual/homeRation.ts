/**
 * v116 : ration ménagère du chien et du chat avec les aliments Ciqual.
 * Énergie : 4 × protéines + 9 × lipides + 4 × glucides chez le chien ; 8,5 pour les lipides chez le chat (FEDIAF 2024, facteurs d'Atwater).
 * Comparaison aux teneurs recommandées par 1 000 kcal (FEDIAF). Aide au calcul : la ration reste une décision du vétérinaire.
 */
import { nutrientNeeds, type EnergyResult } from "../petNutrition";
import type { HomeItem, NutritionProfile } from "../types";
import { ceilOf, numOf, rawOf, type Ciqual, type CiqualFood } from "./index";

type Key = "prot" | "lip" | "gluc" | "fibres" | "cendres" | "eau" | "la" | "ara" | "epadha" | "ca" | "p" | "na" | "k" | "mg" | "fe" | "cu" | "zn" | "mn" | "i" | "se" | "va" | "vd" | "ve" | "b1" | "b2" | "b3" | "b5" | "b6" | "b9" | "b12";
export type Totals = Partial<Record<Key, number>>;

/** Ce qu'apportent 100 g d'un aliment, dans l'unité du besoin (g, mg, µg ou UI). undefined = non mesuré. */
export function per100(c: Ciqual, f: CiqualFood, species: "chien" | "chat", read: (raw: string) => number | undefined = numOf): Totals {
  const n = (k: string) => read(rawOf(c, f, k));
  const div = (x: number | undefined, d: number) => (x === undefined ? undefined : x / d);
  const epa = n("epa"), dha = n("dha");
  return {
    prot: n("prot") ?? n("protj"), lip: n("lip"), gluc: n("gluc"), fibres: n("fibres"), cendres: n("cendres"), eau: n("eau"),
    la: n("la"), ara: div(n("ara"), 1 / 1000), epadha: epa === undefined && dha === undefined ? undefined : (epa ?? 0) + (dha ?? 0),
    ca: div(n("ca"), 1000), p: div(n("p"), 1000), na: div(n("na"), 1000), k: div(n("k"), 1000), mg: div(n("mg"), 1000),
    fe: n("fe"), cu: n("cu"), zn: n("zn"), mn: n("mn"), i: div(n("i"), 1000), se: n("se"),
    // Le chat ne transforme pas le bêta-carotène : seul le rétinol compte pour lui. 1 UI = 0,3 µg de rétinol.
    va: div(species === "chat" ? n("retinol") : n("va"), 0.3),
    vd: div(n("vd"), 1 / 40), ve: n("ve") ?? n("toco"),
    b1: n("b1"), b2: n("b2"), b3: n("b3"), b5: n("b5"), b6: n("b6"), b9: n("b9"), b12: n("b12"),
  };
}

/** Complément (minéral, vitaminé) saisi d'après son étiquette : % pour les macro-éléments, mg/kg ou UI/kg pour le reste. */
export const SUPPLEMENT_FIELDS: { key: Key; label: string; unit: "%" | "mg/kg" | "UI/kg"; main?: boolean }[] = [
  { key: "ca", label: "Calcium", unit: "%", main: true }, { key: "p", label: "Phosphore", unit: "%", main: true }, { key: "na", label: "Sodium", unit: "%", main: true },
  { key: "k", label: "Potassium", unit: "%" }, { key: "mg", label: "Magnésium", unit: "%" },
  { key: "zn", label: "Zinc", unit: "mg/kg" }, { key: "cu", label: "Cuivre", unit: "mg/kg" }, { key: "fe", label: "Fer", unit: "mg/kg" }, { key: "mn", label: "Manganèse", unit: "mg/kg" }, { key: "i", label: "Iode", unit: "mg/kg" }, { key: "se", label: "Sélénium", unit: "mg/kg" },
  { key: "va", label: "Vitamine A", unit: "UI/kg" }, { key: "vd", label: "Vitamine D3", unit: "UI/kg" }, { key: "ve", label: "Vitamine E", unit: "mg/kg" }, { key: "b1", label: "Vitamine B1", unit: "mg/kg" },
];
function supplement100(values: Record<string, number>): Totals {
  const out: Totals = {};
  for (const s of SUPPLEMENT_FIELDS) {
    const v = values[s.key];
    // 1 % = 1 g pour 100 g ; x mg/kg = x/10 mg pour 100 g (sélénium suivi en µg).
    if (v !== undefined && Number.isFinite(v)) out[s.key] = s.unit === "%" ? v : (v / 10) * (s.key === "se" ? 1000 : 1);
  }
  return out;
}

export const kcal100 = (t: Totals, species: "chien" | "chat") => 4 * (t.prot ?? 0) + (species === "chat" ? 8.5 : 9) * (t.lip ?? 0) + 4 * (t.gluc ?? 0);

/** Teneurs minimales par 1 000 kcal : [jeune, adulte]. FEDIAF, guide nutritionnel, juillet 2024 (annexe, tableaux VII-17 et VII-18). */
const MICRO: { key: Key; label: string; unit: string; dog: [number?, number?]; cat: [number?, number?]; max?: { chien?: number; chat?: number } }[] = [
  { key: "ara", label: "Acide arachidonique", unit: "mg", dog: [75], cat: [50, 15] },
  { key: "k", label: "Potassium", unit: "g", dog: [1.1, 1.25], cat: [1.5, 1.5] },
  { key: "mg", label: "Magnésium", unit: "g", dog: [0.1, 0.18], cat: [0.13, 0.1] },
  { key: "fe", label: "Fer", unit: "mg", dog: [22, 9], cat: [20, 20] },
  { key: "cu", label: "Cuivre", unit: "mg", dog: [2.75, 1.8], cat: [2.5, 1.25] },
  { key: "zn", label: "Zinc", unit: "mg", dog: [25, 18], cat: [18.8, 18.8] },
  { key: "mn", label: "Manganèse", unit: "mg", dog: [1.4, 1.44], cat: [2.5, 1.25] },
  { key: "i", label: "Iode", unit: "mg", dog: [0.38, 0.26], cat: [0.45, 0.33] },
  { key: "se", label: "Sélénium", unit: "µg", dog: [100, 57.5], cat: [75, 65] },
  { key: "va", label: "Vitamine A", unit: "UI", dog: [1250, 1515], cat: [2250, 833] },
  { key: "vd", label: "Vitamine D", unit: "UI", dog: [138, 138], cat: [70, 62.5], max: { chien: 800, chat: 7500 } },
  { key: "ve", label: "Vitamine E", unit: "UI", dog: [12.5, 9], cat: [9.5, 9.5] },
  { key: "b1", label: "Vitamine B1", unit: "mg", dog: [0.45, 0.54], cat: [1.4, 1.1] },
  { key: "b2", label: "Vitamine B2", unit: "mg", dog: [1.05, 1.5], cat: [0.8, 0.8] },
  { key: "b3", label: "Vitamine B3", unit: "mg", dog: [3.4, 4.09], cat: [8, 8] },
  { key: "b5", label: "Vitamine B5", unit: "mg", dog: [3, 3.55], cat: [1.43, 1.44] },
  { key: "b6", label: "Vitamine B6", unit: "mg", dog: [0.3, 0.36], cat: [0.63, 0.63] },
  { key: "b9", label: "Vitamine B9", unit: "µg", dog: [54, 64.5], cat: [188, 188] },
  { key: "b12", label: "Vitamine B12", unit: "µg", dog: [7, 8.36], cat: [4.5, 4.4] },
];
export const HOME_SOURCE = "Besoins : FEDIAF, guide nutritionnel (2020 pour les macronutriments, juillet 2024 pour les vitamines et oligo-éléments).";

/** « incomplet » : sous le minimum, mais un aliment au moins n'a pas de mesure, ou seulement « < x » ; on ne peut pas conclure à une carence. */
export type HomeStatus = "ok" | "bas" | "haut" | "incomplet";
export interface HomeRow { key: string; label: string; unit: string; perDay?: number; perMcal?: number; min?: number; max?: number; status: HomeStatus; missing: string[]; macro: boolean }
export interface HomeResult { kcal: number; grams: number; totals: Totals; missing: Partial<Record<Key, string[]>>; rows: HomeRow[]; caP?: number; unknown: string[]; parts: { name: string; kcal: number; grams: number }[] }

export function computeHome(c: Ciqual, items: HomeItem[], p: NutritionProfile, e: EnergyResult): HomeResult {
  const totals: Totals = {};
  const missing: Partial<Record<Key, string[]>> = {};
  // Ce que pourraient encore cacher les valeurs « < x ».
  const hidden: Totals = {};
  const blurred: Partial<Record<Key, string[]>> = {};
  const unknown: string[] = [];
  const parts: HomeResult["parts"] = [];
  let kcal = 0, grams = 0;
  const KEYS: Key[] = ["prot", "lip", "gluc", "fibres", "cendres", "eau", "la", "epadha", "ca", "p", "na", ...MICRO.map((m) => m.key)];
  for (const it of items) {
    if (!(it.grams > 0)) continue;
    const food = it.code ? c.byCode.get(it.code) : undefined;
    if (it.code && !food) { unknown.push(it.name); continue; }
    const t = food ? per100(c, food, p.species) : supplement100(it.values ?? {});
    const k = food ? (kcal100(t, p.species) * it.grams) / 100 : 0;
    kcal += k;
    grams += it.grams;
    parts.push({ name: it.name, kcal: k, grams: it.grams });
    const top = food ? per100(c, food, p.species, ceilOf) : {};
    for (const key of KEYS) {
      if (top[key]) { hidden[key] = (hidden[key] ?? 0) + (top[key]! * it.grams) / 100; (blurred[key] ??= []).push(it.name); }
      const v = t[key];
      if (v !== undefined) totals[key] = (totals[key] ?? 0) + (v * it.grams) / 100;
      // Un complément sans valeur sur l'étiquette ne compte pas comme « non mesuré ».
      else if (food) (missing[key] ??= []).push(it.name);
    }
  }
  const mcal = kcal / 1000;
  const row = (key: Key, label: string, unit: string, min: number | undefined, max: number | undefined, macro: boolean): HomeRow => {
    const perDay = totals[key];
    const perMcal = perDay !== undefined && mcal > 0 ? perDay / mcal : undefined;
    const low = min !== undefined && (perMcal ?? 0) < min * 0.98;
    const could = low && mcal > 0 && ((perDay ?? 0) + (hidden[key] ?? 0)) / mcal >= min * 0.98;
    const miss = [...new Set([...(missing[key] ?? []), ...(could ? blurred[key] ?? [] : [])])];
    const status: HomeStatus = max !== undefined && (perMcal ?? 0) > max * 1.02 ? "haut" : low ? (miss.length ? "incomplet" : "bas") : "ok";
    return { key, label, unit, perDay, perMcal, min, max, status, missing: miss, macro };
  };
  const rows: HomeRow[] = [];
  const MAP: Record<string, Key> = { proteines: "prot", matieres_grasses: "lip", calcium: "ca", phosphore: "p", sodium: "na", omega6: "la", epa_dha: "epadha" };
  let caP: number | undefined;
  for (const n of nutrientNeeds(p, e).rows) {
    if (n.key === "caP") {
      caP = totals.ca && totals.p ? totals.ca / totals.p : undefined;
      const miss = [...new Set([...(missing.ca ?? []), ...(missing.p ?? [])])];
      const bad = caP === undefined ? "bas" : n.min !== undefined && caP < n.min * 0.98 ? "bas" : n.max !== undefined && caP > n.max * 1.02 ? "haut" : "ok";
      rows.push({ key: "caP", label: n.label, unit: "", perDay: caP, perMcal: caP, min: n.min, max: n.max, status: bad !== "ok" && miss.length ? "incomplet" : bad, missing: miss, macro: true });
    } else rows.push(row(MAP[n.key]!, n.label, "g", n.min, n.max, true));
  }
  const young = p.stage === "croissance" || p.stage === "gestation" || p.stage === "lactation";
  // Adulte : comme pour les macronutriments, un animal qui mange peu a besoin d'une ration plus concentrée.
  const divide = young ? 1 : Math.min(1, e.kFinal);
  for (const m of MICRO) {
    const min = (p.species === "chat" ? m.cat : m.dog)[young ? 0 : 1];
    if (min === undefined) continue;
    rows.push(row(m.key, m.label, m.unit, min / divide, m.max?.[p.species], false));
  }
  return { kcal, grams, totals, missing, rows, caP, unknown, parts };
}

/** Met les aliments à l'échelle du besoin (les compléments gardent leur quantité), arrondi à 1 g sous 20 g, 5 g au-delà. */
export function scaleHome(items: HomeItem[], kcal: number, need: number): HomeItem[] {
  if (!(kcal > 0) || !(need > 0)) return items;
  return items.map((i) => {
    if (!i.code) return i;
    const g = (i.grams * need) / kcal;
    return { ...i, grams: g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5 };
  });
}
