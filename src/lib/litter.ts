/**
 * Portées : petits d'une même mère, pesées ensemble. Alertes indicatives (seuils à valider par le vétérinaire) :
 * un petit qui perd du poids d'une pesée à l'autre, ou qui pèse nettement moins que la moyenne de la portée.
 */
import type { DemoDB, Litter, Patient } from "./types";

/** Seuil indicatif, à valider : moins de 75 % du poids moyen de la portée à la même pesée. */
export const LIGHT_RATIO = 0.75;

export const littersOf = (db: DemoDB, motherId: string) => (db.litters ?? []).filter((l) => l.motherId === motherId).sort((a, b) => b.birthDate.localeCompare(a.birthDate));
export const puppiesOf = (db: DemoDB, litterId: string) => db.patients.filter((p) => p.litterId === litterId).sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));

/** Toutes les dates de pesée de la portée, avec le poids (kg) de chaque petit ce jour-là. */
export function weighings(puppies: Patient[]) {
  const dates = [...new Set(puppies.flatMap((p) => p.vitals.filter((v) => v.weightKg > 0).map((v) => v.date.slice(0, 10))))].sort();
  return dates.map((date) => ({
    date,
    weights: Object.fromEntries(puppies.map((p) => [p.id, [...p.vitals].filter((v) => v.date.slice(0, 10) === date && v.weightKg > 0).sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg])) as Record<string, number | undefined>,
  }));
}

export interface LitterAlert {
  patientId: string;
  kind: "perte" | "leger";
  text: string;
}

export function litterAlerts(puppies: Patient[], unit: "g" | "kg" = "g"): LitterAlert[] {
  const w0 = (kg: number) => (unit === "kg" ? `${kg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg` : `${Math.round(kg * 1000)} g`);
  const w = weighings(puppies);
  const out: LitterAlert[] = [];
  const last = w[w.length - 1];
  if (!last) return out;
  const prev = w.length > 1 ? w[w.length - 2] : undefined;
  const vals = Object.values(last.weights).filter((x): x is number => !!x);
  const mean = vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 0;
  for (const p of puppies) {
    const now = last.weights[p.id];
    const before = prev?.weights[p.id];
    if (now && before && now < before) out.push({ patientId: p.id, kind: "perte", text: `${p.name} a perdu ${w0(before - now)} depuis la pesée du ${prev!.date.split("-").reverse().join("/")}.` });
    if (now && vals.length >= 3 && now < mean * LIGHT_RATIO) out.push({ patientId: p.id, kind: "leger", text: `${p.name} pèse ${w0(now)}, nettement moins que la moyenne de la portée (${w0(mean)}).` });
  }
  return out;
}

export const litterLabel = (db: DemoDB, l: Litter) => {
  const m = db.patients.find((p) => p.id === l.motherId);
  return `${l.code} · ${m?.name ?? "?"} · née le ${l.birthDate.split("-").reverse().join("/")}`;
};
