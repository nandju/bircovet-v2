/**
 * v104 : registre du cheptel d'une exploitation, par espèce. Lots (effectifs), animaux identifiés (catégorie, âge,
 * mère), dernier poids (pesé ou estimé) et poids moyens par catégorie. Calculs purs, sans effet de bord.
 */
import { speciesOf } from "./farmProfile";
import { currentHeadcount } from "./services/farmsService";
import type { Farm, FarmAnimal, HerdCategory } from "./types";

export const HERD_CATEGORY_LABEL: Record<HerdCategory, string> = {
  reproductrice: "Femelle reproductrice",
  reproducteur: "Mâle reproducteur",
  jeune: "Jeune (petit)",
  engraissement: "Engraissement",
  autre: "Autre",
};

/** Catégorie déduite quand elle n'est pas notée : un animal avec une mère est un jeune. */
export const categoryOf = (a: FarmAnimal): HerdCategory => a.category ?? (a.motherId ? "jeune" : "autre");

/** Âge en clair : depuis la date de naissance, sinon le texte saisi. */
export function ageOf(a: Pick<FarmAnimal, "birthDate" | "ageText">, today: string): string {
  if (!a.birthDate) return a.ageText ?? "—";
  const b = new Date(`${a.birthDate}T12:00:00`);
  const t = new Date(`${today}T12:00:00`);
  const days = Math.round((t.getTime() - b.getTime()) / 864e5);
  if (days < 0) return "—";
  if (days < 60) return `${days} j`;
  const months = Math.floor(days / 30.44);
  if (months < 24) return `${months} mois`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} an${y > 1 ? "s" : ""} ${m} mois` : `${y} an${y > 1 ? "s" : ""}`;
}

/** Âge en mois (pour trier et grouper), si la naissance est connue. */
export const ageMonths = (a: Pick<FarmAnimal, "birthDate">, today: string) =>
  a.birthDate ? Math.max(0, (Date.parse(`${today}T12:00:00`) - Date.parse(`${a.birthDate}T12:00:00`)) / (30.44 * 864e5)) : undefined;

/** Dernier poids connu : pesé de préférence, sinon estimé par les mensurations. */
export function lastWeight(a: FarmAnimal): { kg: number; estimated: boolean; date: string } | undefined {
  for (const m of a.measures ?? []) {
    if (m.weightKg) return { kg: m.weightKg, estimated: false, date: m.date };
    if (m.estimatedKg) return { kg: m.estimatedKg, estimated: true, date: m.date };
  }
  return undefined;
}

export interface HerdGroup {
  species: string;
  lots: Farm["lots"];
  heads: number;
  /** Effectif total : têtes des lots + animaux identifiés rattachés à aucun lot. */
  total: number;
  animals: FarmAnimal[];
  byCategory: { category: HerdCategory; count: number; avgKg?: number; weighed: number }[];
  avgKg?: number;
  weighed: number;
  /** Petits par mère (nombre de jeunes identifiés rattachés). */
  youngPerMother: Map<string, number>;
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : undefined);

/** Le cheptel regroupé par espèce : lots actifs, effectif, animaux identifiés et poids moyens. */
export function herdGroups(f: Farm): HerdGroup[] {
  const species = new Set<string>();
  for (const l of f.lots) if (l.status === "actif") species.add(speciesOf(l.species));
  const present = (f.animals ?? []).filter((a) => a.status === "present");
  for (const a of present) species.add(speciesOf(a.species));
  return [...species].sort().map((sp) => {
    const lots = f.lots.filter((l) => l.status === "actif" && speciesOf(l.species) === sp);
    const animals = present.filter((a) => speciesOf(a.species) === sp);
    const cats = new Map<HerdCategory, FarmAnimal[]>();
    for (const a of animals) cats.set(categoryOf(a), [...(cats.get(categoryOf(a)) ?? []), a]);
    const order: HerdCategory[] = ["reproductrice", "reproducteur", "jeune", "engraissement", "autre"];
    const byCategory = order.filter((c) => cats.has(c)).map((c) => {
      const ws = cats.get(c)!.map(lastWeight).filter(Boolean).map((w) => w!.kg);
      return { category: c, count: cats.get(c)!.length, avgKg: avg(ws), weighed: ws.length };
    });
    const ws = animals.map(lastWeight).filter(Boolean).map((w) => w!.kg);
    const youngPerMother = new Map<string, number>();
    for (const a of animals) if (a.motherId) youngPerMother.set(a.motherId, (youngPerMother.get(a.motherId) ?? 0) + 1);
    const heads = lots.reduce((s, l) => s + currentHeadcount(f, l.id), 0);
    const lotIds = new Set(lots.map((l) => l.id));
    return { species: sp, lots, heads, total: heads + animals.filter((a) => !a.lotId || !lotIds.has(a.lotId)).length, animals, byCategory, avgKg: avg(ws), weighed: ws.length, youngPerMother };
  });
}

/**
 * Lecture d'une liste collée (une ligne par animal) : « n° ; sexe ; catégorie ; naissance ; mère ; nom ».
 * Séparateur ; ou tabulation (copie d'Excel). Sexe : F/M, femelle/mâle. Naissance : 31/12/2025 ou 2025-12-31.
 */
export function parseAnimalList(text: string, species: string, existing: FarmAnimal[]): { rows: (Omit<FarmAnimal, "id" | "status" | "addedAt"> & { line: number; motherTag?: string })[]; errors: string[] } {
  const errors: string[] = [];
  const rows: (Omit<FarmAnimal, "id" | "status" | "addedAt"> & { line: number; motherTag?: string })[] = [];
  const byTag = new Map(existing.filter((a) => a.status === "present").map((a) => [a.tag.toLowerCase(), a]));
  const cat = (s: string): HerdCategory | undefined => {
    const n = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    if (!n) return undefined;
    if (/^(jeune|petit|chevreau|agneau|veau|porcelet|poulain|lapereau)/.test(n)) return "jeune";
    if (/^(repro.*f|femelle repro|reproductrice|mere|truie|brebis|chevre$|vache|jument|anesse)/.test(n)) return "reproductrice";
    if (/^(repro.*m|male repro|reproducteur|bouc|belier|taureau|verrat|etalon)/.test(n)) return "reproducteur";
    if (/^(engrais|finition)/.test(n)) return "engraissement";
    return "autre";
  };
  const date = (s: string) => {
    const t = s.trim();
    if (!t) return undefined;
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    if (m) return t;
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(t);
    if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return null;
  };
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || /^n[°o]?\s*[;\t]|^numero|^num[eé]ro/i.test(line)) return;
    const c = line.split(/[;\t]/).map((x) => x.trim());
    const tag = c[0];
    if (!tag) return;
    const sx = (c[1] ?? "").toLowerCase();
    const sex = /^f/.test(sx) ? "femelle" : /^m/.test(sx) ? "male" : undefined;
    const birth = date(c[3] ?? "");
    if (birth === null) errors.push(`Ligne ${i + 1} : date de naissance illisible (« ${c[3]} »).`);
    const motherTag = c[4] || undefined;
    const mother = motherTag ? byTag.get(motherTag.toLowerCase()) : undefined;
    rows.push({ line: i + 1, tag, sex, category: cat(c[2] ?? "") ?? (motherTag ? "jeune" : undefined), birthDate: birth || undefined, motherId: mother?.id, motherTag, name: c[5] || undefined, species });
  });
  return { rows, errors };
}
