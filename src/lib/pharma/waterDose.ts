/**
 * v141 : produits dosés par litre d'eau de boisson (« 1 mL par litre », « 1 g pour 2 L », « 1 sachet pour 100 L »).
 * Le poids ne sert pas : on part de l'eau bue dans la journée. Sources : notice écrite sur la fiche, posologie par espèce,
 * puis formulaire. Sans concentration, on ne convertit pas une dose de matière active en volume de produit.
 */
import type { DemoDB, DosePurpose, Product } from "../types";
import { unitContent } from "../farmExpress";
import { WATER_GUIDE } from "../feedTables";
import { daysFromDuration } from "../treatments";
import { rulesFor } from "./compute";
import { concOf, type InstantDose } from "./instantDose";
import { labelDoseList } from "./labelDose";
import { speciesFromPatient, type SpeciesCode } from "./model";
import { purposeOf } from "./purpose";
import { allMolecules, statusOf } from "./state";

export interface WaterDose {
  /** Quantité par litre d'eau, dans `unit`. */
  perL: number;
  unit: string;
  /** Faux : quantité de matière active, la concentration du produit manque. */
  real: boolean;
  /** La règle telle qu'elle est écrite : « 1 mL par litre d'eau ». */
  rule: string;
  frequency?: string;
  duration?: string;
  purpose?: DosePurpose;
  detail: string;
  warnings: string[];
  sure: boolean;
}

const fr = (x: number, d = 3) => x.toLocaleString("fr-FR", { maximumFractionDigits: d });
const LIQUID = /^(ml|millilitres?)$/i, POWDER = /^(g|grammes?)$/i;
const plural = (n: number, u: string) => (n >= 2 && u.length > 2 && !/s$/i.test(u) ? `${u}s` : u);

/** « 200 mL », « 1,2 L », « 2,5 sachets ». */
export function waterQty(n: number, unit: string): string {
  if (LIQUID.test(unit)) return n >= 1000 ? `${fr(n / 1000, 2)} L` : `${fr(n, n < 10 ? 2 : 0)} mL`;
  if (POWDER.test(unit)) return n >= 1000 ? `${fr(n / 1000, 2)} kg` : `${fr(n, n < 10 ? 2 : 0)} g`;
  return `${fr(n, 2)} ${plural(n, unit)}`;
}
export const waterRule = (qty: number, unit: string, litres = 1) => `${fr(qty)} ${plural(qty, unit)} ${litres === 1 ? "par litre d'eau" : `pour ${fr(litres)} litres d'eau`}`;

/** mg/L ou g/L de matière active → produit par litre, si la concentration le permet. */
export function activeToProduct(value: number, unit: string, conc?: { value: number; unit: string }): { perL: number; unit: string } | undefined {
  const mg = /^g\/L$/.test(unit) ? value * 1000 : /^µg\/L$/.test(unit) ? value / 1000 : /^mg\/L$/.test(unit) ? value : NaN;
  if (!(mg > 0) || !conc || !(conc.value > 0)) return undefined;
  const c = conc.value;
  if (conc.unit === "mg/mL") return { perL: mg / c, unit: "mL" };
  if (conc.unit === "µg/mL") return { perL: mg / (c / 1000), unit: "mL" };
  if (conc.unit === "%") return { perL: mg / (c * 10), unit: "mL" };
  if (conc.unit === "mg/g" || conc.unit === "g/kg") return { perL: mg / c, unit: "g" };
  return undefined;
}

export function waterDoses(db: DemoDB, p: Product | undefined, species: string | undefined): WaterDose[] {
  if (!p) return [];
  const code: SpeciesCode | undefined = speciesFromPatient(species) ?? (species?.trim() ? `x:${species.trim()}` : undefined);
  const mols = (p.composition ?? []).map((c) => allMolecules(db).find((m) => m.id === c.moleculeId)).filter((m) => !!m);
  const danger = code ? [...new Set(mols.flatMap((m) => rulesFor(m, code).filter((a) => a.level === "danger").map((a) => a.text)))] : [];
  const label = labelDoseList(p, species).filter((d) => d.perWater! > 0 && d.qty > 0);
  if (label.length) return label.map((d) => ({ perL: d.qty / d.perWater!, unit: d.unit, real: true, rule: waterRule(d.qty, d.unit, d.perWater), frequency: d.frequency, duration: d.duration, purpose: d.purpose, detail: "Notice du fabricant", warnings: danger, sure: true }));
  if (!code) return [];
  const conc = concOf(p);
  const make = (min: number, max: number, unit: string, x: Pick<WaterDose, "frequency" | "duration" | "purpose" | "sure">, src: string): WaterDose => {
    const mid = (min + max) / 2, own = unit === "mL/L" ? { perL: mid, unit: "mL" } : activeToProduct(mid, unit, conc);
    const u = unit.split("/")[0]!, q = own ?? { perL: mid, unit: u };
    return { ...x, ...q, real: !!own, rule: own ? waterRule(own.perL, own.unit) : `${fr(mid)} ${u} de matière active par litre d'eau`, detail: `${src} : ${fr(mid)} ${unit}${min !== max ? ` (${fr(min)} à ${fr(max)})` : ""}${own && unit !== "mL/L" ? ` · ${fr(conc!.value)} ${conc!.unit}` : ""}`, warnings: [...danger, ...(own ? [] : ["Concentration absente de la fiche du produit : écrivez-la pour obtenir la quantité de produit."])] };
  };
  const same = (a: string) => a === code || (speciesFromPatient(a.replace(/^x:/, "")) ?? a) === code || (a === "x:Volaille" && /^x:(poule|poulet|dinde|pintade|canard|oie|caille)/i.test(code)) || (code === "x:Volaille" && /^x:(poule|dinde|pintade|canard|oie|caille)/i.test(a));
  const mine = (p.speciesDoses ?? []).filter((d) => same(d.species) && d.min > 0);
  if (mine.length) return mine.filter((d) => /\/L$/.test(d.unit)).map((d) => make(d.min, d.max && d.max > d.min ? d.max : d.min, d.unit, { frequency: d.frequency, duration: d.duration ?? (daysFromDuration(d.note) ? d.note : undefined), purpose: d.purpose, sure: true }, "Fiche du produit"));
  if (mols.length !== 1) return [];
  return mols[0]!.posologies.filter((x) => x.species === code && /\/L$/.test(x.unit)).map((x) => make(x.min, x.max, x.unit, { frequency: x.frequency, purpose: purposeOf(db, x).purpose, sure: statusOf(db, mols[0]!.id) === "valide" }, "Formulaire"));
}

/** Contenu d'un conditionnement dans l'unité de la dose (mL, g, sachet…). */
export function packContent(p: Product, unit: string): number {
  const c = unitContent(p);
  if (c.qty > 0 && c.unit.toLowerCase() === unit.toLowerCase()) return c.qty;
  if (POWDER.test(unit)) { const m = /(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i.exec(p.name); if (m) return Number(m[1]!.replace(",", ".")) * (m[2]!.toLowerCase() === "kg" ? 1000 : 1); }
  const one = (p.stockUnit ?? "").trim().toLowerCase().replace(/s$/, "");
  return one && one === unit.trim().toLowerCase().replace(/s$/, "") ? 1 : NaN;
}

export interface WaterPlan { perDay: number; total: number; packs?: number; box: string }
export function waterPlan(p: Product | undefined, d: Pick<WaterDose, "perL" | "unit" | "real">, litres: number, days: number): WaterPlan | undefined {
  if (!(d.perL > 0) || !(litres > 0)) return undefined;
  const n = days > 0 ? days : 1, r = (x: number) => Math.round(x * 1000) / 1000, perDay = r(d.perL * litres), total = r(d.perL * litres * n);
  const c = p && d.real ? packContent(p, d.unit) : 0;
  return { perDay, total, packs: c ? Math.ceil(total / c - 1e-9) : undefined, box: (p?.stockUnit ?? "unité").toLowerCase() };
}

/** Ce qui part sur l'ordonnance : la règle, puis la quantité par jour si l'eau est connue. */
export function waterApplied(d: WaterDose, plan: WaterPlan | undefined, litres: number, days: number): InstantDose {
  const n = days > 0 ? days : undefined;
  return {
    text: `${d.rule}${plan ? ` (${waterQty(plan.perDay, d.unit)} dans ${fr(litres)} L par jour)` : ""}`, qty: 0, unit: d.unit, route: "dans l'eau de boisson", frequency: d.frequency, duration: n ? `${n} jour${n > 1 ? "s" : ""}` : d.duration,
    purpose: d.purpose, detail: d.detail, warnings: d.warnings, sure: d.sure, ...(plan && d.real ? { water: { total: plan.total, days: n ?? 1, packs: plan.packs } } : {}),
  };
}

/** Repères publiés d'eau bue, pour un effectif : à remplacer par le relevé du compteur ou des abreuvoirs. */
export const waterGuide = (species: string | undefined, heads: number) =>
  WATER_GUIDE.filter((g) => g.species.toLowerCase() === (species ?? "").trim().toLowerCase()).map((g) => { const k = g.per ? heads / 1000 : heads; return { label: g.category, min: Math.round(g.min * k * 10) / 10, max: Math.round(g.max * k * 10) / 10 }; });
