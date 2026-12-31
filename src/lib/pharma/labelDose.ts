import type { LabelDose, Product } from "../types";
import { purposeLabel } from "./purpose";

/** Unités qu'on fractionne au quart (comprimés sécables), au dixième (liquides), ou pas du tout (pipettes, sachets). */
const QUARTER = /compri|cp\b|tablet|gélule|gelule/i;
const WHOLE = /pipette|sachet|ampoule|collier|bolus/i;

export const STORAGE_LABEL: Record<NonNullable<Product["storageTemp"]>, string> = { ambiante: "Température ambiante", moins25: "Au-dessous de 25 °C", refrigere: "Au réfrigérateur (2 à 8 °C)", congele: "Congelé" };

const FRAC: Record<number, string> = { 0.25: "¼", 0.5: "½", 0.75: "¾" };
function quarterText(x: number) {
  const q = Math.round(x * 4) / 4;
  const w = Math.floor(q);
  const f = q - w;
  return { value: q, text: w ? `${w}${FRAC[f] ? ` ${FRAC[f]}` : ""}` : FRAC[f] ?? "0" };
}

export interface LabelDoseResult {
  dose: LabelDose;
  value: number;
  text: string;
  warning?: string;
}

const ALIAS: Record<string, string[]> = { equide: ["equi", "chev", "cheval", "jument", "ane"], bovin: ["bovi", "vache", "veau", "boeuf"], ovin: ["ovin", "mout", "agne", "breb"], caprin: ["capr", "chevre"], porcin: ["porc", "truie"], volaille: ["vola", "poul", "dind", "pint", "cana"] };
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** La dose est-elle écrite pour cette espèce ? */
function forSpecies(d: LabelDose, species: string) {
  const s = plain(species);
  const words = plain(d.species ?? "").split(/[^a-z]+/).filter(Boolean);
  return words.some((w) => (ALIAS[s] ?? [s.slice(0, 4)]).some((a) => (s === "equide" && w.startsWith("chevr") ? false : w.startsWith(a))));
}

function toResult(d: LabelDose, kg: number): LabelDoseResult {
  const raw = (d.qty * kg) / d.perKg;
  let value: number;
  let txt: string;
  if (WHOLE.test(d.unit)) {
    value = Math.max(1, Math.ceil(raw - 0.05));
    txt = String(value);
  } else if (QUARTER.test(d.unit)) {
    const q = quarterText(raw);
    value = q.value;
    txt = q.text;
  } else {
    value = Math.round(raw * 10) / 10;
    txt = value.toLocaleString("fr-FR");
  }
  const plural = value > 1 && !/s$/.test(d.unit) && !/^(mL|g|kg|mg|µg)$/i.test(d.unit) ? "s" : "";
  // Arrondi : une dose nulle ne se propose pas, un écart net se dit.
  const exact = raw.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  const gap = raw > 0 ? Math.round((value / raw - 1) * 100) : 0;
  const rounding = WHOLE.test(d.unit) ? "" : !(value > 0) ? `Dose exacte ${exact} ${d.unit} : trop petite pour être mesurée ainsi.` : Math.abs(gap) > 20 ? `Dose exacte ${exact} ${d.unit} : l'arrondi donne ${gap > 0 ? "+" : "−"}${Math.abs(gap)} %.` : "";
  const range = d.minKg && kg < d.minKg ? `Poids sous le minimum de la notice (${d.minKg} kg).` : d.maxKg && kg > d.maxKg ? `Poids au-dessus du maximum de la notice (${d.maxKg} kg) : vérifier.` : undefined;
  const warning = [range, rounding].filter(Boolean).join(" ") || undefined;
  return { dose: d, value, text: `${txt} ${d.unit}${plural}`, warning };
}

/**
 * v131 : toutes les doses de la notice pour ce poids et cette espèce (préventive, curative…).
 * Une dose écrite pour une autre espèce n'est jamais proposée.
 */
export function labelDosesFor(p: Pick<Product, "labelDoses">, kg: number, species?: string): LabelDoseResult[] {
  if (!(kg > 0)) return [];
  return labelDoseList(p, species).filter((d) => !d.perWater && d.perKg > 0).map((d) => toResult(d, kg));
}

/** Doses de la notice pour cette espèce, au poids ou dans l'eau. */
export function labelDoseList(p: Pick<Product, "labelDoses">, species?: string): LabelDose[] {
  const all = p.labelDoses ?? [];
  const named = species?.trim() ? all.filter((d) => d.species?.trim() && forSpecies(d, species)) : [];
  const general = all.filter((d) => !d.species?.trim());
  return named.length ? named : general.length || species?.trim() ? general : all;
}

/** Première dose du fabricant pour un poids : « 2 ½ comprimés » pour 12 kg à 1 cp / 5 kg. */
export const labelDoseFor = (p: Pick<Product, "labelDoses">, kg: number, species?: string): LabelDoseResult | null => labelDosesFor(p, kg, species)[0] ?? null;

export const labelDoseRule = (d: LabelDose) => `${d.purpose ? `${purposeLabel(d.purpose)} : ` : ""}${String(d.qty).replace(".", ",")} ${d.unit} pour ${d.perWater ? `${String(d.perWater).replace(".", ",")} L d'eau de boisson` : `${String(d.perKg).replace(".", ",")} kg`}${d.frequency ? `, ${d.frequency}` : ""}${d.duration ? `, ${d.duration}` : ""}${d.species ? ` (${d.species})` : ""}`;
