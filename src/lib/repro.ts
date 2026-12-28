/**
 * Suivi des chaleurs : prochaines chaleurs attendues, mise bas prévue après saillie ou IA.
 * Les dates découlent des repères de l'espèce (lib/young.ts), à valider par le vétérinaire.
 */
import { addDays } from "./format";
import type { DemoDB, HeatRecord, Patient } from "./types";
import { reproRefs, youngKey } from "./young";

/** v123 : nombre de saillies notées (une ligne peut en compter plusieurs). */
export const matingTotal = (l: { count?: number }[]) => l.reduce((n, m) => n + (m.count ?? 1), 0);
export const matingCountOk = (n: number | undefined) => n === undefined || (Number.isInteger(n) && n >= 1 && n <= 50);
/** « 3 saillies », « 1 insémination ». */
export const matingsText = (n: number, kind: "saillie" | "ia") => `${n} ${kind === "ia" ? "insémination" : "saillie"}${n > 1 ? "s" : ""}`;
export const HEAT_METHODS: Record<HeatRecord["method"], string> = {
  observation: "Observation",
  frottis: "Frottis vaginal",
  progesterone: "Dosage de progestérone",
  detecteur: "Détecteur ou marqueur",
  autre: "Autre",
};

export const heatsOf = (p: Patient) => [...(p.heats ?? [])].sort((a, b) => b.date.localeCompare(a.date));

export const isFemale = (p: Patient) => p.sex === "femelle";

export interface ReproForecast {
  /** Prochaines chaleurs attendues (si la femelle n'est pas déclarée gestante). */
  nextHeat?: string;
  /** Mise bas prévue (dernière saillie ou IA de la période, sauf gestation négative). */
  birth?: string;
  /** Date de la saillie ou IA servant au calcul. */
  matedOn?: string;
  pregnant?: boolean;
  cycleDays?: number;
  gestationDays?: number;
}

export function forecast(db: Pick<DemoDB, "settings">, p: Patient): ReproForecast {
  const refs = reproRefs(db.settings, youngKey(p.species));
  const last = heatsOf(p)[0];
  if (!last) return { cycleDays: refs.cycleDays, gestationDays: refs.gestationDays };
  const mating = [...last.matings].sort((a, b) => b.date.localeCompare(a.date))[0];
  const res = last.pregnancy?.result;
  const pregnant = res === "gestante";
  const birth = mating && res !== "vide" && refs.gestationDays ? addDays(mating.date, refs.gestationDays) : undefined;
  const nextHeat = !pregnant && refs.cycleDays ? addDays(last.date, refs.cycleDays) : undefined;
  return { nextHeat, birth, matedOn: mating?.date, pregnant, cycleDays: refs.cycleDays, gestationDays: refs.gestationDays };
}

export interface ReproAlert {
  patientId: string;
  kind: "chaleurs" | "mise_bas";
  date: string;
  text: string;
}

/** Femelles suivies dont les chaleurs ou la mise bas approchent (fenêtres de quelques jours). */
export function reproAlerts(db: DemoDB, today: string): ReproAlert[] {
  const out: ReproAlert[] = [];
  for (const p of db.patients) {
    if (p.vitalStatus !== "vivant" || p.archived || !p.heats?.length) continue;
    const f = forecast(db, p);
    if (f.birth && f.birth >= addDays(today, -3) && f.birth <= addDays(today, 10)) out.push({ patientId: p.id, kind: "mise_bas", date: f.birth, text: `${p.name} : mise bas prévue vers le ${f.birth.split("-").reverse().join("/")}` });
    else if (f.nextHeat && f.nextHeat >= addDays(today, -2) && f.nextHeat <= addDays(today, 4)) out.push({ patientId: p.id, kind: "chaleurs", date: f.nextHeat, text: `${p.name} : chaleurs attendues vers le ${f.nextHeat.split("-").reverse().join("/")}` });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
