import {necText} from "./condition";
import type { Consultation } from "./types";

type V = Pick<Consultation, "weightKg" | "temperature" | "heartRate" | "respRate" | "mucous" | "crtSec" | "dehydrationPct" | "condition" | "bodyCondition" | "painScore" | "pulse" | "glycemia">;

/** Constantes sur une ligne. */
export function vitalsText(c: V) {
  return [
    c.weightKg && `${c.weightKg} kg`,
    c.temperature && `T° ${c.temperature} °C`,
    c.heartRate && `FC ${c.heartRate} bpm`,
    c.respRate && `FR ${c.respRate} mvt/min`,
    c.pulse && `pouls ${c.pulse.toLowerCase()}`,
    c.mucous && `muqueuses ${c.mucous.toLowerCase()}`,
    c.crtSec !== undefined && `TRC ${c.crtSec} s`,
    c.dehydrationPct !== undefined && `déshydratation ${c.dehydrationPct} %`,
    c.condition?necText(c.condition,c.weightKg):c.bodyCondition && `NEC ${c.bodyCondition}/9`,
    c.painScore !== undefined && `douleur ${c.painScore}/10`,
    c.glycemia && `glycémie ${c.glycemia} g/L`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Normes des constantes par espèce (adulte au repos) : repères usuels des manuels de médecine vétérinaire.
 * Le jeune animal a une fréquence cardiaque et respiratoire plus élevée, le stress et la chaleur les font monter :
 * les écarts sont signalés pour attirer l'attention, jamais bloquants. Chaque clinique peut ajuster ces valeurs.
 */
export interface VitalNorm {
  tMin: number;
  tMax: number;
  hrMin: number;
  hrMax: number;
  rrMin: number;
  rrMax: number;
}

export const VITAL_NORMS: Record<string, VitalNorm> = {
  Chien: { tMin: 37.5, tMax: 39.2, hrMin: 60, hrMax: 140, rrMin: 10, rrMax: 30 },
  Chat: { tMin: 37.8, tMax: 39.2, hrMin: 140, hrMax: 220, rrMin: 20, rrMax: 40 },
  Bovin: { tMin: 37.8, tMax: 39.2, hrMin: 48, hrMax: 84, rrMin: 26, rrMax: 50 },
  Ovin: { tMin: 38.3, tMax: 39.9, hrMin: 60, hrMax: 120, rrMin: 12, rrMax: 30 },
  Caprin: { tMin: 38.5, tMax: 39.7, hrMin: 70, hrMax: 120, rrMin: 15, rrMax: 30 },
  Porcin: { tMin: 38.7, tMax: 39.8, hrMin: 70, hrMax: 120, rrMin: 32, rrMax: 58 },
  Volaille: { tMin: 40.6, tMax: 42.0, hrMin: 250, hrMax: 400, rrMin: 12, rrMax: 37 },
  Lapin: { tMin: 38.5, tMax: 40.0, hrMin: 130, hrMax: 325, rrMin: 30, rrMax: 60 },
  Équidé: { tMin: 37.2, tMax: 38.3, hrMin: 28, hrMax: 44, rrMin: 10, rrMax: 24 },
};

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Norme d'une espèce (réglage de la clinique prioritaire), ajustée pour un jeune (moins de 6 mois : FC et FR plus hautes). */
export function vitalNorm(species: string | undefined, opts: { overrides?: Record<string, Partial<VitalNorm>>; ageMonths?: number } = {}): (VitalNorm & { species: string; young: boolean }) | null {
  if (!species) return null;
  const key = Object.keys(VITAL_NORMS).find((k) => norm(k) === norm(species)) ?? Object.keys(opts.overrides ?? {}).find((k) => norm(k) === norm(species));
  if (!key) return null;
  const base = { ...(VITAL_NORMS[key] ?? ({} as VitalNorm)), ...(opts.overrides?.[key] ?? {}) } as VitalNorm;
  if ([base.tMin, base.tMax, base.hrMin, base.hrMax, base.rrMin, base.rrMax].some((x) => typeof x !== "number")) return null;
  const young = opts.ageMonths !== undefined && opts.ageMonths < 6 && ["Chien", "Chat", "Bovin", "Ovin", "Caprin", "Porcin", "Équidé"].includes(key);
  return young ? { ...base, hrMax: Math.round(base.hrMax * 1.4), rrMax: Math.round(base.rrMax * 1.5), species: key, young } : { ...base, species: key, young };
}

export interface VitalFlag {
  field: "temperature" | "heartRate" | "respRate";
  level: "bas" | "haut";
  severe: boolean;
  label: string;
}

/** Lecture d'une constante par rapport à la norme de l'espèce. */
export function vitalFlags(c: Pick<V, "temperature" | "heartRate" | "respRate">, n: VitalNorm | null): VitalFlag[] {
  if (!n) return [];
  const out: VitalFlag[] = [];
  const t = c.temperature;
  if (t !== undefined) {
    if (t < n.tMin) out.push({ field: "temperature", level: "bas", severe: t < n.tMin - 1, label: t < n.tMin - 1 ? "Hypothermie marquée" : "Hypothermie" });
    else if (t > n.tMax) out.push({ field: "temperature", level: "haut", severe: t > n.tMax + 1.5, label: t > n.tMax + 1.5 ? "Hyperthermie marquée (fièvre forte ou coup de chaleur)" : "Hyperthermie" });
  }
  const hr = c.heartRate;
  if (hr !== undefined && hr > 0) {
    if (hr < n.hrMin) out.push({ field: "heartRate", level: "bas", severe: hr < n.hrMin * 0.75, label: "Bradycardie" });
    else if (hr > n.hrMax) out.push({ field: "heartRate", level: "haut", severe: hr > n.hrMax * 1.25, label: "Tachycardie" });
  }
  const rr = c.respRate;
  if (rr !== undefined && rr > 0) {
    if (rr < n.rrMin) out.push({ field: "respRate", level: "bas", severe: rr < n.rrMin * 0.6, label: "Bradypnée" });
    else if (rr > n.rrMax) out.push({ field: "respRate", level: "haut", severe: rr > n.rrMax * 1.5, label: "Tachypnée (polypnée)" });
  }
  return out;
}

export const normText = (n: VitalNorm) => `T° ${n.tMin}–${n.tMax} °C · FC ${n.hrMin}–${n.hrMax} · FR ${n.rrMin}–${n.rrMax}`;

/** Points à noter : constantes hors normes de l'espèce, puis les autres repères (TRC, muqueuses…). Signalés, jamais bloquants. */
export function vitalAlerts(c: V, n?: VitalNorm | null): string[] {
  const out: string[] = [];
  if (n) out.push(...vitalFlags(c, n).map((f) => f.label.toLowerCase()));
  else {
    if (c.temperature !== undefined && c.temperature > 39.4) out.push("hyperthermie");
    if (c.temperature !== undefined && c.temperature < 37.5) out.push("hypothermie");
  }
  if (c.crtSec !== undefined && c.crtSec > 2) out.push("TRC allongé");
  if (c.mucous && /p[âa]les|cyanos|ict[ée]r/i.test(c.mucous)) out.push(`muqueuses ${c.mucous.toLowerCase()}`);
  if (c.dehydrationPct !== undefined && c.dehydrationPct >= 5) out.push(`déshydratation ${c.dehydrationPct} %`);
  if (c.painScore !== undefined && c.painScore >= 5) out.push("douleur marquée : prévoir l'analgésie");
  if (c.bodyCondition !== undefined && c.bodyCondition <= 3) out.push("maigreur");
  if (c.bodyCondition !== undefined && c.bodyCondition >= 7) out.push("surpoids");
  if (c.glycemia !== undefined && c.glycemia < 0.6) out.push("hypoglycémie possible");
  if (c.glycemia !== undefined && c.glycemia > 2) out.push("hyperglycémie possible");
  return out;
}
