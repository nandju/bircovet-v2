import type { ProphyKind } from "./types";

/** Une étape du schéma : modèle (jours seulement) ou programme appliqué (avec dates). */
export interface SchemaStep {
  id: string;
  day: number;
  week?: number;
  kind: ProphyKind;
  label: string;
  product?: string;
  dose?: string;
  route?: string;
  note?: string;
  dueDate?: string;
  done?: boolean;
  doneDate?: string;
}

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export interface Group { key: string; title: string; sub?: string; steps: SchemaStep[] }

/** Regroupe les étapes : par semaine pour un programme court, par mois sinon. */
export function groupSteps(steps: SchemaStep[], firstDay: number, fromOne = false): Group[] {
  const span = Math.max(0, ...steps.map((s) => s.day)) - firstDay;
  const byWeek = span <= 70;
  const dated = steps.every((s) => s.dueDate);
  const out: Group[] = [];
  for (const s of steps) {
    let key: string, title: string, sub: string | undefined;
    if (byWeek) {
      // Même façon de compter que la saisie : départ J1, semaine 1 = J1 à J7 ; départ J0, semaine 6 = à partir de J42.
      const w = Math.floor((s.day - (fromOne ? 1 : 0)) / 7), from = w * 7 + (fromOne ? 1 : 0);
      key = `w${w}`;
      title = fromOne ? `Semaine ${w + 1}` : w <= 0 ? "Au départ" : `Semaine ${w}`;
      sub = `J${from} à J${from + 6}`;
    } else if (dated) {
      const d = s.dueDate!.slice(0, 7);
      key = d;
      title = `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
    } else {
      const m = Math.floor((s.day - firstDay) / 30);
      key = `m${m}`;
      title = `Mois ${m + 1}`;
      sub = `J${firstDay + m * 30} à J${firstDay + m * 30 + 29}`;
    }
    const g = out.find((x) => x.key === key);
    if (g) g.steps.push(s);
    else out.push({ key, title, sub, steps: [s] });
  }
  return out;
}

