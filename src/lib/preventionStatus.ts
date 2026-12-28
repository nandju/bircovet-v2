import type { Patient, Vaccination } from "./types";

/** Même vaccin malgré une majuscule, un accent ou un espace en trop (« Rabisin » et « rabisin »). */
export const vaccineKey = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Dernière injection de chaque vaccin : elle seule porte le rappel, les précédentes sont dépassées. */
export function lastVaccines(p: Pick<Patient, "vaccinations">): Vaccination[] {
  const byName = new Map<string, Vaccination>();
  for (const v of p.vaccinations ?? []) {
    const k = vaccineKey(v.name), cur = byName.get(k);
    if (!cur || cur.date < v.date) byName.set(k, v);
  }
  return [...byName.values()];
}

/** Vaccins et soins préventifs d'un animal : le dernier de chaque nom, et ceux dont le rappel est passé. */
export function preventionStatus(p: Pick<Patient, "vaccinations">, today: string) {
  const list = lastVaccines(p).sort((a, b) => b.date.localeCompare(a.date));
  const due = list.filter((v) => v.nextDue).map((v) => ({ ...v, day: v.nextDue!.slice(0, 10) }));
  return { last: list[0], late: due.filter((v) => v.day < today), next: due.filter((v) => v.day >= today).sort((a, b) => a.day.localeCompare(b.day))[0] };
}
