import type { LabelDose, Product } from "../types";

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

/** Dose du fabricant pour un poids : « 2 ½ comprimés » pour 12 kg à 1 cp / 5 kg. */
export function labelDoseFor(p: Pick<Product, "labelDoses">, kg: number, species?: string): LabelDoseResult | null {
  if (!(kg > 0) || !p.labelDoses?.length) return null;
  const s = (species ?? "").toLowerCase();
  const d = p.labelDoses.find((x) => x.species && s && x.species.toLowerCase().includes(s.slice(0, 4))) ?? p.labelDoses.find((x) => !x.species) ?? p.labelDoses[0]!;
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
  const warning = d.minKg && kg < d.minKg ? `Poids sous le minimum de la notice (${d.minKg} kg).` : d.maxKg && kg > d.maxKg ? `Poids au-dessus du maximum de la notice (${d.maxKg} kg) : vérifier.` : undefined;
  return { dose: d, value, text: `${txt} ${d.unit}${plural}`, warning };
}

export const labelDoseRule = (d: LabelDose) => `${String(d.qty).replace(".", ",")} ${d.unit} pour ${String(d.perKg).replace(".", ",")} kg${d.frequency ? `, ${d.frequency}` : ""}${d.duration ? `, ${d.duration}` : ""}${d.species ? ` (${d.species})` : ""}`;
