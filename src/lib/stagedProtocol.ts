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

export const whenLabel = (s: Pick<ProtocolStep, "n" | "unit">) => (!s.n ? "Jour 0" : `+ ${s.n} ${s.unit === "mois" ? "mois" : `${s.unit}${s.n > 1 ? "s" : ""}`}`);

/** Date d'une étape. Un mois après le 31 janvier donne le dernier jour de février. */
export function stepDate(start: string, s: Pick<ProtocolStep, "n" | "unit">): string {
  if (s.unit !== "mois") return addDays(start, s.unit === "semaine" ? s.n * 7 : s.n);
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1 + s.n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

const REF = "2026-01-01";
/** Étapes dans l'ordre du calendrier (l'ordre de saisie est gardé pour un même jour). */
export const sortSteps = <T extends Pick<ProtocolStep, "n" | "unit">>(steps: T[]) => steps.map((s, i) => ({ s, i, d: daysBetween(REF, stepDate(REF, s)) })).sort((a, b) => a.d - b.d || a.i - b.i).map((x) => x.s);

export const stepAmount = (lines: InvoiceLine[], stepId: string) => lines.filter((l) => l.stepId === stepId).reduce((t, l) => t + lineTotal(l), 0);

/** Texte à envoyer au client (WhatsApp). */
export function protocolText(name: string, steps: ProtocolStep[], lines: InvoiceLine[], start?: string): string {
  const out = [name];
  for (const s of sortSteps(steps)) {
    const a = stepAmount(lines, s.id);
    out.push(`\n*${whenLabel(s)}${start ? ` (${formatDate(stepDate(start, s))})` : ""}* : ${s.title}${a ? ` : ${formatXOF(a)}` : ""}`);
    if (s.why) out.push(s.why);
  }
  out.push(`\nTotal : ${formatXOF(lines.reduce((t, l) => t + lineTotal(l), 0))}`);
  return out.join("\n");
}
