import type { Patient, Vaccination } from "./types";

/** Vaccins et soins préventifs d'un animal : le dernier de chaque nom, et ceux dont le rappel est passé. */
export function preventionStatus(p: Pick<Patient, "vaccinations">, today: string) {
  const byName = new Map<string, Vaccination>();
  for (const v of p.vaccinations) {
    const cur = byName.get(v.name);
    if (!cur || cur.date < v.date) byName.set(v.name, v);
  }
  const list = [...byName.values()].sort((a, b) => b.date.localeCompare(a.date));
  const due = list.filter((v) => v.nextDue).map((v) => ({ ...v, day: v.nextDue!.slice(0, 10) }));
  return { last: list[0], late: due.filter((v) => v.day < today), next: due.filter((v) => v.day >= today).sort((a, b) => a.day.localeCompare(b.day))[0] };
}
