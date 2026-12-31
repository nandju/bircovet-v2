import { estimateWeight, type Measures, type WeightEstimate } from "./barymetry";
import type { Condition } from "./condition";
import type { DemoDB, Settings } from "./types";

/**
 * v133 : poids des ruminants par le mètre ruban, selon la race et l'état corporel (tous deux facultatifs).
 * Seules des équations publiées sont reprises, avec leur source et leurs limites. Une race sans équation publiée
 * trouvée garde la formule générale : aucune équation n'est inventée.
 */
export type RuminantGroup = "bovin" | "ovin" | "caprin";
export type BodyState = "tres_maigre" | "maigre" | "normal" | "gras";
export interface WeightBasis { formula?: string; state?: BodyState }

export function ruminantGroup(species: string): RuminantGroup | undefined {
  const s = species.toLowerCase();
  if (/bovin|vache|taureau|veau|génisse|z[ée]bu/.test(s)) return "bovin";
  if (/ovin|mouton|brebis|b[ée]lier|agneau/.test(s)) return "ovin";
  if (/caprin|ch[eè]vre|bouc/.test(s)) return "caprin";
  return undefined;
}

interface Equation {
  /** Absent : les deux sexes. */
  sex?: "male" | "femelle";
  length?: boolean;
  /** Tours de poitrine (cm) couverts par l'étude, ou proches de la moyenne publiée. */
  min: number;
  max: number;
  kg: (chest: number, length: number) => number;
  /** Écart annoncé par l'étude, en kg. */
  margin?: (kg: number) => { kg: number; what: string };
  who: string;
}
export interface BreedFormula {
  id: string;
  group: RuminantGroup;
  label: string;
  match: RegExp;
  limit: string;
  source: string;
  url: string;
  equations: Equation[];
}

const sd = (kg: number) => () => ({ kg, what: "écart-type de l'étude" });
const REMVT = "https://revues.cirad.fr/index.php/REMVT/article/download/";

export const BREED_FORMULAS: BreedFormula[] = [
  {
    id: "ndama", group: "bovin", label: "N'Dama (jeunes)", match: /n.?dama/i,
    limit: "Établie sur des jeunes à dents de lait (107 mâles, 87 femelles). Pas valable pour un N'Dama adulte.",
    source: "Bovins N'Dama du ranch de Madina-Diassa, Mali — Revue d'élevage et de médecine vétérinaire des pays tropicaux", url: `${REMVT}8384/8378/8385`,
    equations: [
      { sex: "male", min: 105, max: 136, kg: (x) => 2.65 * x - 196.22, who: "jeune mâle" },
      { sex: "femelle", min: 108, max: 138, kg: (x) => 2.21 * x - 141.64, who: "jeune femelle" },
    ],
  },
  {
    id: "borgou", group: "bovin", label: "Borgou", match: /borgou/i,
    limit: "115 bovins de tous âges, tour de poitrine de 60 à 166 cm.",
    source: "Barymétrie du bovin Borgou au Bénin — Revue d'élevage et de médecine vétérinaire des pays tropicaux", url: `${REMVT}9158/9152/9159`,
    equations: [{ min: 60, max: 166, kg: (x) => Math.exp(-8.0806 + 2.7116 * Math.log(x)), margin: (kg) => ({ kg: kg * 0.234, what: "8 animaux sur 10" }), who: "tous âges" }],
  },
  {
    id: "azawak", group: "bovin", label: "Zébu Azawak", match: /azawak/i,
    limit: "Niger : 325 bovins, surtout jeunes (3 sur 4 ont deux ans au plus). Taureau : 175 animaux au Mali. Tours de poitrine non précisés par les études.",
    source: "Dodo, Pandey et Illiassou, zébu Azawak au Niger, 2001 ; taureaux : Touré et coll., Mali, 2017", url: `${REMVT}9808/9802/9809`,
    equations: [
      { length: true, min: 60, max: 180, kg: (x, z) => 0.02697 * x * x - 4.25 * x + 1.535 * z + 96.145, margin: sd(11), who: "poitrine et longueur" },
      { sex: "femelle", min: 70, max: 180, kg: (x) => 0.0281 * x * x - 3.294 * x + 125.217, margin: sd(15), who: "femelle, poitrine seule" },
      { sex: "male", min: 120, max: 210, kg: (x) => 0.036282 * x * x - 5.740076 * x + 309.491414, margin: sd(45), who: "taureau, poitrine seule" },
    ],
  },
  {
    id: "kouri", group: "bovin", label: "Kouri", match: /kouri/i,
    limit: "475 bovins d'au moins 4 ans, au Niger. Tour de poitrine moyen : 158 cm.",
    source: "Gréma et coll., taurin Kouri du Niger, Journal of Applied Biosciences, 2018", url: "https://core.ac.uk/download/478448863.pdf",
    equations: [{ min: 138, max: 178, kg: (x) => 5.12 * x - 485.53, who: "adulte" }],
  },
  {
    id: "poulfouli", group: "ovin", label: "Mouton Poulfouli", match: /poulfouli/i,
    limit: "Moutons de marché du nord du Cameroun, parents du Djallonké mais plus grands.",
    source: "Moutons Poulfouli des marchés de l'Extrême-Nord du Cameroun — Livestock Research for Rural Development, 3 (1)", url: "https://lrrd.org/lrrd3/1/hardouin.htm",
    equations: [
      { sex: "male", min: 58, max: 89, kg: (x) => Math.exp(-8.0007 + 2.6506 * Math.log(x)), who: "bélier" },
      { sex: "femelle", min: 51, max: 86, kg: (x) => Math.exp(-7.3839 + 2.5051 * Math.log(x)), who: "brebis" },
    ],
  },
  {
    id: "naine", group: "caprin", label: "Chèvre naine d'Afrique de l'Ouest", match: /naine|djallonk/i,
    limit: "Étude sur 244 chèvres naines, de la première année à 4-5 ans.",
    source: "Chèvre naine d'Afrique de l'Ouest — African Journal of Biotechnology", url: "https://ajol.info/index.php/ajb/article/view/59069/47377",
    equations: [{ min: 33, max: 65, kg: (x) => 0.53 * x - 13.6, who: "mâles et femelles" }],
  },
];

export const formulasOf = (species: string) => { const g = ruminantGroup(species); return BREED_FORMULAS.filter((f) => f.group === g); };
/** Équation publiée de la race notée au dossier, s'il y en a une. */
export const formulaOfBreed = (species: string, breed?: string) => (breed ? formulasOf(species).find((f) => f.match.test(breed)) : undefined);

export interface RuminantEstimate extends WeightEstimate {
  key: string;
  url?: string;
  /** Équation propre à une race. */
  breed?: boolean;
  limit?: string;
  margin?: string;
  /** Mesure en dehors des animaux de l'étude : à ne pas retenir en premier. */
  out?: boolean;
}

/** Estimations possibles, la mieux adaptée en premier. `formula` : "" ou absent = race du dossier, "generale" = formule générale seule. */
export function ruminantEstimates(i: { species: string; breed?: string; sex?: string; formula?: string } & Measures): RuminantEstimate[] {
  const general: RuminantEstimate[] = estimateWeight(i.species, i).map((e) => ({ ...e, key: e.method }));
  if (i.formula === "generale") return general;
  const f = i.formula ? formulasOf(i.species).find((x) => x.id === i.formula) : formulaOfBreed(i.species, i.breed);
  if (!f || !i.chestCm) return general;
  const x = i.chestCm, sex = i.sex?.startsWith("male") ? "male" : i.sex?.startsWith("femelle") ? "femelle" : undefined;
  const mine = f.equations
    .filter((e) => (!e.length || i.lengthCm) && (!e.sex || !sex || e.sex === sex))
    .map((e): RuminantEstimate | undefined => {
      const raw = e.kg(x, i.lengthCm ?? 0), m = e.margin?.(raw);
      if (!(raw > 0)) return undefined;
      return {
        key: `${f.id}-${e.who}`, kg: raw < 50 ? Math.round(raw * 10) / 10 : Math.round(raw), method: `${f.label} · ${e.who}`, source: f.source, url: f.url, breed: true, limit: f.limit,
        margin: m && `± ${Math.max(1, Math.round(m.kg))} kg (${m.what})`, out: x < e.min || x > e.max || undefined,
      };
    })
    .filter((e): e is RuminantEstimate => !!e);
  return [...mine.filter((e) => !e.out), ...general, ...mine.filter((e) => e.out)];
}

/* ---------------- État corporel ---------------- */

export const BODY_STATES: { value: BodyState; label: string }[] = [
  { value: "tres_maigre", label: "Très maigre" },
  { value: "maigre", label: "Maigre" },
  { value: "normal", label: "Normal" },
  { value: "gras", label: "Gras" },
];
export const stateLabel = (s?: BodyState) => BODY_STATES.find((x) => x.value === s)?.label ?? "";

/** État déduit de la note déjà saisie (grilles bovin et ovin, 1 à 5). Autres grilles : le vétérinaire choisit. */
export function stateOfCondition(c?: Condition): BodyState | undefined {
  if (!c || c.scores.length !== 1 || !["dairy", "sheep"].includes(c.scale)) return undefined;
  const x = c.scores[0]!;
  return x <= 1.5 ? "tres_maigre" : x <= 2 ? "maigre" : x >= 4 ? "gras" : "normal";
}

/** Pourcentage choisi par la clinique : négatif pour un animal maigre, positif pour un animal gras. */
export function statePct(s: Pick<Settings, "weightStates">, state?: BodyState): number | undefined {
  const w = s.weightStates;
  const v = state === "tres_maigre" ? w?.veryThin : state === "maigre" ? w?.thin : state === "gras" ? w?.fat : undefined;
  return v ? (state === "gras" ? v : -v) : undefined;
}
export const correctKg = (kg: number, pct: number) => { const x = kg * (1 + pct / 100); return x < 50 ? Math.round(x * 10) / 10 : Math.round(x); };
export const pctText = (p: number) => `${p > 0 ? "+" : "−"} ${Math.abs(Math.round(p * 10) / 10).toLocaleString("fr-FR")} %`;

/* ---------------- Vérification par les pesées de la clinique ---------------- */

export interface Check { breed: string; state?: BodyState; estimated: number; weighed: number; gap: number }

/** Animaux pesés ET mesurés le même jour : écart entre le poids réel et la formule (dernière mesure de chaque animal). */
export function weightChecks(db: Pick<DemoDB, "farms" | "consultations" | "patients">): Check[] {
  const out: Check[] = [];
  const add = (species: string, breed: string | undefined, sex: string | undefined, chestCm: number, lengthCm: number | undefined, weighed: number, state?: BodyState) => {
    const e = ruminantEstimates({ species, breed, sex, chestCm, lengthCm })[0];
    if (!e || !ruminantGroup(species)) return;
    out.push({ breed: `${species}${breed ? ` · ${breed}` : ", race non précisée"}`, state, estimated: e.kg, weighed, gap: ((weighed - e.kg) / e.kg) * 100 });
  };
  for (const f of db.farms) for (const a of f.animals ?? []) {
    const m = (a.measures ?? []).find((x) => x.weightKg && x.chestCm);
    if (m) add(a.species, a.breed, a.sex, m.chestCm!, m.lengthCm, m.weightKg!, m.bodyState ?? stateOfCondition(m.condition));
  }
  const seen = new Set<string>();
  for (const c of [...db.consultations].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!c.measures?.chest || !c.weightKg || c.weightMethod || seen.has(c.patientId)) continue;
    const p = db.patients.find((x) => x.id === c.patientId);
    if (!p) continue;
    seen.add(p.id);
    add(p.species, p.breed, p.sex, c.measures.chest, c.measures.length, c.weightKg, c.weightBasis?.state ?? stateOfCondition(c.condition));
  }
  return out;
}

export function checkGroups(list: Check[], by: (c: Check) => string) {
  const m = new Map<string, Check[]>();
  for (const c of list) m.set(by(c), [...(m.get(by(c)) ?? []), c]);
  return [...m].map(([label, xs]) => ({ label, n: xs.length, gap: xs.reduce((t, x) => t + x.gap, 0) / xs.length, spread: xs.reduce((t, x) => t + Math.abs(x.gap), 0) / xs.length })).sort((a, b) => b.n - a.n);
}
