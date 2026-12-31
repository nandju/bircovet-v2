import { lineTotal } from "./calc";
import { addDays, daysBetween, formatDate, formatXOF } from "./format";
import type { DelayUnit, InvoiceLine, ProtocolStep } from "./types";

/** v129 : protocole par étapes (voyage, suite de vaccins, suivi) : quand, quoi faire, pourquoi, combien. */
export const DELAY_UNITS: { value: DelayUnit; label: string }[] = [
  { value: "jour", label: "jour(s)" },
  { value: "semaine", label: "semaine(s)" },
  { value: "mois", label: "mois" },
];
/** Ce que l'étape devient dans le dossier de l'animal. */
export const STEP_KINDS = [
  { value: "autre", label: "Acte ou démarche" },
  { value: "vaccination", label: "Vaccin (inscrit au carnet)" },
  { value: "deparasitage", label: "Déparasitage" },
  { value: "pesee", label: "Pesée ou contrôle" },
];

export const whenLabel = (s: Pick<ProtocolStep, "n" | "unit" | "after">) => (!s.n ? (s.after ? "Le même jour" : "Jour 0") : `+ ${s.n} ${s.unit === "mois" ? "mois" : `${s.unit}${s.n > 1 ? "s" : ""}`}`);

/** Date d'une étape. Un mois après le 31 janvier donne le dernier jour de février. */
export function stepDate(start: string, s: Pick<ProtocolStep, "n" | "unit">): string {
  if (s.unit !== "mois") return addDays(start, s.unit === "semaine" ? s.n * 7 : s.n);
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1 + s.n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

type Linked = Pick<ProtocolStep, "id" | "n" | "unit" | "after">;
/** v133 : « après : Vaccin rage » quand le délai se compte depuis une autre étape. */
export function afterLabel(s: Pick<ProtocolStep, "n" | "after">, steps: Pick<ProtocolStep, "id" | "title">[]): string {
  const r = s.after ? steps.find((x) => x.id === s.after) : undefined;
  return r ? `${s.n ? "après" : "que"} : ${r.title.trim() || "étape sans titre"}` : "";
}
export const whenText = (s: ProtocolStep, steps: ProtocolStep[]) => [whenLabel(s), afterLabel(s, steps)].filter(Boolean).join(" ");

/** Dates de toutes les étapes. Une date changée à la main (`fixed`) entraîne les étapes comptées depuis elle. */
export function stepDates(start: string, steps: Linked[], fixed: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {};
  const get = (s: Linked, seen: string[]): string => {
    if (out[s.id]) return out[s.id]!;
    const ref = s.after && !seen.includes(s.after) ? steps.find((x) => x.id === s.after) : undefined;
    return (out[s.id] = fixed[s.id] ?? stepDate(ref ? get(ref, [...seen, s.id]) : start, s));
  };
  for (const s of steps) get(s, [s.id]);
  return out;
}

/** Étapes qui dépendent de celle-ci, directement ou non (pour ne jamais tourner en rond). */
export function dependents(steps: Pick<ProtocolStep, "id" | "after">[], id: string): Set<string> {
  const out = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const s of steps) if (s.after && !out.has(s.id) && (s.after === id || out.has(s.after))) { out.add(s.id); grew = true; }
  }
  return out;
}

const REF = "2026-01-01";
/** Étapes dans l'ordre du calendrier (l'ordre de saisie est gardé pour un même jour). */
export const sortSteps = <T extends Linked>(steps: T[]) => {
  const at = stepDates(REF, steps);
  return steps.map((s, i) => ({ s, i, d: daysBetween(REF, at[s.id]!) })).sort((a, b) => a.d - b.d || a.i - b.i).map((x) => x.s);
};

export const stepAmount = (lines: InvoiceLine[], stepId: string) => lines.filter((l) => l.stepId === stepId).reduce((t, l) => t + lineTotal(l), 0);

/** Texte à envoyer au client (WhatsApp). */
export function protocolText(name: string, steps: ProtocolStep[], lines: InvoiceLine[], start?: string): string {
  const out = [name], at = start ? stepDates(start, steps) : undefined;
  for (const s of sortSteps(steps)) {
    const a = stepAmount(lines, s.id);
    out.push(`\n*${whenText(s, steps)}${at ? ` (${formatDate(at[s.id]!)})` : ""}* : ${s.title}${a ? ` : ${formatXOF(a)}` : ""}`);
    if (s.why) out.push(s.why);
  }
  out.push(`\nTotal : ${formatXOF(lines.reduce((t, l) => t + lineTotal(l), 0))}`);
  return out.join("\n");
}
