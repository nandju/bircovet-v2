/**
 * Alimentation du bétail : matières premières, besoins simplifiés des ruminants (UF, MAD),
 * formulation d'un aliment pour volailles et porcs (énergie, protéines, minéraux), carré de Pearson.
 *
 * Les valeurs sont des moyennes indicatives tirées des tables d'alimentation tropicales courantes :
 * la composition réelle varie selon la variété, la récolte, le séchage et le fournisseur.
 * Le vétérinaire les ajuste dans « Matières premières » et vérifie toute formule avant de la remettre.
 */
import type { FeedIngredient } from "./types";

export type IngredientSeed = Omit<FeedIngredient, "id" | "active" | "updatedAt">;

export const FEED_GROUPS: Record<FeedIngredient["group"], string> = {
  cereale: "Céréales et tubercules (énergie)",
  son: "Sons et issues",
  tourteau: "Tourteaux et graines (protéines)",
  animal: "Protéines animales",
  fourrage: "Fourrages",
  mineral: "Minéraux et compléments",
  autre: "Autres",
};

/** Valeurs moyennes indicatives (brut sauf UF et MAD, exprimées par kg de matière sèche). */
export const FEED_DEFAULTS: IngredientSeed[] = [
  { name: "Maïs grain", group: "cereale", dm: 88, uf: 1.2, mad: 75, pb: 8.5, cb: 2.2, ca: 0.02, p: 0.27, emVol: 3300, emPorc: 3350 },
  { name: "Sorgho grain", group: "cereale", dm: 88, uf: 1.1, mad: 70, pb: 9.5, cb: 2.5, ca: 0.03, p: 0.3, emVol: 3200, emPorc: 3250 },
  { name: "Mil", group: "cereale", dm: 88, uf: 1.05, mad: 80, pb: 10.5, cb: 3, ca: 0.03, p: 0.3, emVol: 3100, emPorc: 3150 },
  { name: "Brisures de riz", group: "cereale", dm: 88, uf: 1.15, mad: 60, pb: 8, cb: 1, ca: 0.03, p: 0.12, emVol: 3150, emPorc: 3300 },
  { name: "Cossettes de manioc séchées", group: "cereale", dm: 88, uf: 1.1, mad: 10, pb: 2.5, cb: 4, ca: 0.15, p: 0.1, emVol: 3100, emPorc: 3250, maxVol: 20, maxPorc: 40, note: "Bien séchées (sinon toxiques). Très pauvres en protéines : à associer à un tourteau." },
  { name: "Son de blé", group: "son", dm: 88, uf: 0.85, mad: 115, pb: 15.5, cb: 10, ca: 0.12, p: 1, emVol: 1700, emPorc: 2200, maxVol: 10, maxPorc: 25 },
  { name: "Son de riz", group: "son", dm: 90, uf: 0.75, mad: 75, pb: 12, cb: 12, ca: 0.08, p: 1.4, emVol: 2300, emPorc: 2500, maxVol: 10, maxPorc: 20, note: "Rancit vite : à utiliser frais." },
  { name: "Tourteau de soja", group: "tourteau", dm: 88, uf: 1.1, mad: 400, pb: 45, cb: 6, ca: 0.3, p: 0.65, emVol: 2250, emPorc: 3150 },
  { name: "Tourteau d'arachide", group: "tourteau", dm: 90, uf: 1.05, mad: 400, pb: 45, cb: 7, ca: 0.15, p: 0.55, emVol: 2600, emPorc: 3100, maxVol: 15, maxPorc: 15, note: "Refuser tout lot moisi (aflatoxines)." },
  { name: "Tourteau de coton", group: "tourteau", dm: 90, uf: 0.95, mad: 330, pb: 40, cb: 12, ca: 0.2, p: 1, emVol: 1850, emPorc: 2400, maxVol: 10, maxPorc: 10, note: "Gossypol : limité chez les volailles et les porcs, à éviter chez les pondeuses." },
  { name: "Tourteau de palmiste", group: "tourteau", dm: 90, uf: 0.85, mad: 120, pb: 16, cb: 16, ca: 0.25, p: 0.6, emVol: 1700, emPorc: 2200, maxVol: 10, maxPorc: 20 },
  { name: "Graine de coton", group: "tourteau", dm: 92, uf: 1, mad: 140, pb: 22, cb: 22, ca: 0.15, p: 0.65, ruminantOnly: true, note: "Ruminants adultes seulement, au plus 2 à 3 kg par jour pour un bovin." },
  { name: "Farine de poisson", group: "animal", dm: 90, pb: 58, cb: 1, ca: 5, p: 2.8, emVol: 2800, emPorc: 2900, maxVol: 8, maxPorc: 8, note: "Monogastriques. Au-delà de 8 %, goût de poisson dans la viande et les œufs." },
  { name: "Coquillage ou calcaire broyé", group: "mineral", dm: 98, ca: 37, p: 0 },
  { name: "Phosphate bicalcique", group: "mineral", dm: 97, ca: 24, p: 18 },
  { name: "Sel de cuisine", group: "mineral", dm: 99, maxVol: 0.4, maxPorc: 0.5 },
  { name: "Complément minéral et vitaminé (CMV, prémix)", group: "mineral", dm: 98, note: "Dose selon le fabricant (souvent 0,25 à 2,5 % de l'aliment)." },
  { name: "Huile de palme", group: "autre", dm: 99, emVol: 8500, emPorc: 8000, maxVol: 6, maxPorc: 5, note: "Relève l'énergie des aliments pour poulets de chair. Huile fraîche, non rance." },
  { name: "Mélasse de canne", group: "autre", dm: 75, uf: 1, mad: 10, pb: 3.5, cb: 0, ca: 0.8, p: 0.08, emVol: 1900, emPorc: 2400, maxVol: 5, maxPorc: 10 },
  { name: "Drêche de brasserie fraîche", group: "autre", dm: 25, uf: 0.8, mad: 180, pb: 6, cb: 4, ca: 0.1, p: 0.15, emPorc: 500, maxPorc: 15, note: "Se conserve mal : 2 à 3 jours, ou ensilée." },
  { name: "Fourrage vert (Panicum, Brachiaria)", group: "fourrage", dm: 22, uf: 0.6, mad: 50, pb: 2.2, cb: 7.5, ca: 0.1, p: 0.06, ruminantOnly: true },
  { name: "Foin de graminées", group: "fourrage", dm: 88, uf: 0.5, mad: 25, pb: 6, cb: 30, ca: 0.35, p: 0.15, ruminantOnly: true },
  { name: "Paille de riz", group: "fourrage", dm: 90, uf: 0.4, mad: 0, pb: 3.5, cb: 32, ca: 0.2, p: 0.08, ruminantOnly: true },
  { name: "Paille traitée à l'urée", group: "fourrage", dm: 80, uf: 0.5, mad: 35, pb: 7, cb: 30, ca: 0.2, p: 0.08, ruminantOnly: true },
  { name: "Fanes d'arachide", group: "fourrage", dm: 90, uf: 0.55, mad: 75, pb: 11, cb: 25, ca: 1.2, p: 0.15, ruminantOnly: true },
  { name: "Fanes de niébé", group: "fourrage", dm: 90, uf: 0.6, mad: 100, pb: 14, cb: 22, ca: 1.2, p: 0.2, ruminantOnly: true },
  { name: "Ensilage de maïs", group: "fourrage", dm: 30, uf: 0.85, mad: 35, pb: 2.4, cb: 6, ca: 0.08, p: 0.06, ruminantOnly: true },
  { name: "Feuilles de Leucaena", group: "fourrage", dm: 30, uf: 0.75, mad: 170, pb: 7.5, cb: 5, ca: 0.5, p: 0.06, ruminantOnly: true, note: "Au plus 30 % de la matière sèche de la ration (mimosine)." },
];

/* ---------------- Ruminants : besoins journaliers simplifiés ---------------- */

export type RuminantSpecies = "bovin" | "ovin" | "caprin";
export type RuminantState = "entretien" | "lactation" | "croissance" | "gestation";

export interface RuminantProfile {
  species: RuminantSpecies;
  state: RuminantState;
  weight: number;
  /** Lait par jour (litres). */
  milk?: number;
  /** Gain moyen quotidien visé (g/j). */
  gain?: number;
}

export const RUMINANT_LABEL: Record<RuminantSpecies, string> = { bovin: "Bovin", ovin: "Ovin (mouton)", caprin: "Caprin (chèvre)" };
export const RUMINANT_STATE: Record<RuminantState, string> = { entretien: "Entretien (adulte, sans production)", lactation: "Lactation", croissance: "Croissance, engraissement (embouche)", gestation: "Fin de gestation (3 derniers mois, ou 6 dernières semaines chez la brebis et la chèvre)" };

export interface RuminantNeeds {
  uf: number;
  mad: number;
  /** Matière sèche que l'animal peut ingérer (kg/j). */
  dmMax: number;
  ca: number;
  p: number;
  detail: string[];
}

/**
 * Besoins journaliers en UF et MAD (repères tropicaux simplifiés) :
 * bovin, entretien 1,4 + 0,6 × P/100 UF et 0,6 g MAD par kg de poids ;
 * petits ruminants, entretien 0,033 × P^0,75 UF et 2,5 g MAD × P^0,75 ;
 * lait 0,4 UF et 55 g MAD par litre (0,45 UF et 60 g chez la chèvre et la brebis) ;
 * croissance 2,5 + 0,004 × P UF et 400 − 0,2 × P g MAD par kg de gain (petits ruminants : 3 UF et 300 g) ;
 * fin de gestation, supplément d'environ un quart (énergie) et deux cinquièmes (azote) de l'entretien.
 */
export function ruminantNeeds(r: RuminantProfile): RuminantNeeds {
  const P = Math.max(0, r.weight);
  const big = r.species === "bovin";
  const mw = Math.pow(P, 0.75);
  let uf = big ? 1.4 + (0.6 * P) / 100 : 0.033 * mw;
  let mad = big ? 0.6 * P : 2.5 * mw;
  const detail = [`Entretien : ${fmt(uf, 2)} UF, ${fmt(mad, 0)} g MAD`];
  if (r.state === "lactation" && (r.milk ?? 0) > 0) {
    const kUf = big ? 0.4 : 0.45;
    const kMad = big ? 55 : 60;
    uf += kUf * r.milk!;
    mad += kMad * r.milk!;
    detail.push(`Lait ${fmt(r.milk!, 1)} L : + ${fmt(kUf * r.milk!, 2)} UF, + ${fmt(kMad * r.milk!, 0)} g MAD`);
  }
  if (r.state === "croissance" && (r.gain ?? 0) > 0) {
    const kg = r.gain! / 1000;
    const kUf = big ? 2.5 + 0.004 * P : 3;
    const kMad = big ? Math.max(250, 400 - 0.2 * P) : 300;
    uf += kUf * kg;
    mad += kMad * kg;
    detail.push(`Gain ${fmt(r.gain!, 0)} g/j : + ${fmt(kUf * kg, 2)} UF, + ${fmt(kMad * kg, 0)} g MAD`);
  }
  if (r.state === "gestation") {
    const eu = (big ? 0.25 : 0.3) * uf;
    const em = (big ? 0.4 : 0.5) * mad;
    uf += eu;
    mad += em;
    detail.push(`Fin de gestation : + ${fmt(eu, 2)} UF, + ${fmt(em, 0)} g MAD`);
  }
  const dmPct = r.species === "bovin" ? 2.5 : r.species === "ovin" ? 3 : 3.5;
  const dmMax = (P * dmPct) / 100;
  detail.push(`Capacité d'ingestion : environ ${fmt(dmPct, 1)} % du poids en matière sèche`);
  // Calcium et phosphore : repères grossiers (g/j)
  const ca = big ? 0.04 * P + 3 * (r.milk ?? 0) + 15 * ((r.gain ?? 0) / 1000) : 0.06 * P + 3.5 * (r.milk ?? 0) + 10 * ((r.gain ?? 0) / 1000);
  const p = big ? 0.03 * P + 1.7 * (r.milk ?? 0) + 8 * ((r.gain ?? 0) / 1000) : 0.04 * P + 1.5 * (r.milk ?? 0) + 6 * ((r.gain ?? 0) / 1000);
  return { uf, mad, dmMax, ca, p, detail };
}

export interface RationLine { ing: FeedIngredient; kg: number }

/** Apports d'une ration (quantités en kg brut par animal et par jour). */
export function rationSupply(lines: RationLine[]) {
  let dm = 0, uf = 0, mad = 0, ca = 0, p = 0, cost = 0, forageDm = 0, leucDm = 0;
  for (const { ing, kg } of lines) {
    if (!(kg > 0)) continue;
    const ms = (kg * ing.dm) / 100;
    dm += ms;
    uf += ms * (ing.uf ?? 0);
    mad += ms * (ing.mad ?? 0);
    ca += (kg * (ing.ca ?? 0) * 10);
    p += (kg * (ing.p ?? 0) * 10);
    if (ing.price) cost += kg * ing.price;
    if (ing.group === "fourrage") forageDm += ms;
    if (/leucaena/i.test(ing.name)) leucDm += ms;
  }
  return { dm, uf, mad, ca, p, cost, forageShare: dm ? forageDm / dm : 0, leucShare: dm ? leucDm / dm : 0 };
}

/** Valeur d'un kg brut d'aliment pour un ruminant. */
export const perKgBrut = (i: FeedIngredient) => ({ uf: ((i.uf ?? 0) * i.dm) / 100, mad: ((i.mad ?? 0) * i.dm) / 100 });

/**
 * Compléments à ajouter pour couvrir les manques en UF et en MAD avec deux aliments :
 * résout a·A + b·B = manque (énergie et azote). Si une solution est négative, un seul aliment couvre l'énergie.
 */
export function supplementsFor(lack: { uf: number; mad: number }, a: FeedIngredient, b?: FeedIngredient): { kgA: number; kgB: number; note?: string } {
  const A = perKgBrut(a);
  const dUf = Math.max(0, lack.uf);
  const dMad = Math.max(0, lack.mad);
  if (!b) return { kgA: A.uf > 0 ? dUf / A.uf : 0, kgB: 0 };
  const B = perKgBrut(b);
  const det = A.uf * B.mad - B.uf * A.mad;
  if (Math.abs(det) > 1e-9) {
    const kgA = (dUf * B.mad - B.uf * dMad) / det;
    const kgB = (A.uf * dMad - dUf * A.mad) / det;
    if (kgA >= 0 && kgB >= 0) return { kgA, kgB };
    // Un des deux suffit : celui qui couvre le manque principal apporte déjà assez de l'autre
    if (kgB < 0 && A.uf > 0) return { kgA: dUf / A.uf, kgB: 0, note: `${a.name} seul couvre l'énergie et apporte déjà assez d'azote : ${b.name} n'est pas nécessaire.` };
    if (kgA < 0 && B.mad > 0) return { kgA: 0, kgB: dMad / B.mad, note: `${b.name} seul couvre l'azote et apporte déjà assez d'énergie : ${a.name} n'est pas nécessaire.` };
  }
  // Aliments de même profil : l'énergie d'abord, l'azote sera un peu au-dessus ou en dessous
  return { kgA: A.uf > 0 ? dUf / A.uf : 0, kgB: 0, note: "Ces deux aliments ont le même profil : choisissez un aliment plus riche en azote (tourteau) pour le second." };
}

/* ---------------- Formulation d'un aliment (volailles, porcs) ---------------- */

export interface MixTarget {
  key: string;
  label: string;
  species: "volaille" | "porc";
  em: [number, number];
  pb: [number, number];
  ca: [number, number];
  pMin: number;
  cbMax: number;
  cbMin?: number;
}

/** Repères courants en élevage tropical (aliment complet, par kg brut). À adapter à la souche et au CMV utilisé. */
export const MIX_TARGETS: MixTarget[] = [
  { key: "chair_demarrage", label: "Poulet de chair, démarrage (0 à 10–14 jours)", species: "volaille", em: [2950, 3050], pb: [21, 23], ca: [0.9, 1.05], pMin: 0.65, cbMax: 4 },
  { key: "chair_croissance", label: "Poulet de chair, croissance", species: "volaille", em: [3000, 3150], pb: [19, 21], ca: [0.85, 0.95], pMin: 0.6, cbMax: 5 },
  { key: "chair_finition", label: "Poulet de chair, finition", species: "volaille", em: [3100, 3200], pb: [17, 19], ca: [0.8, 0.9], pMin: 0.55, cbMax: 5 },
  { key: "poulette", label: "Poulette (8 à 18 semaines)", species: "volaille", em: [2700, 2850], pb: [15, 16.5], ca: [0.9, 1.1], pMin: 0.55, cbMax: 6 },
  { key: "pondeuse", label: "Pondeuse", species: "volaille", em: [2700, 2800], pb: [16, 17.5], ca: [3.5, 4], pMin: 0.55, cbMax: 6 },
  { key: "porcelet", label: "Porcelet (sevrage à 25 kg)", species: "porc", em: [3200, 3300], pb: [18, 20], ca: [0.7, 0.9], pMin: 0.6, cbMax: 4 },
  { key: "porc_croissance", label: "Porc en croissance (25 à 60 kg)", species: "porc", em: [3100, 3200], pb: [16, 17], ca: [0.65, 0.8], pMin: 0.55, cbMax: 6 },
  { key: "porc_finition", label: "Porc en finition (60 kg et plus)", species: "porc", em: [3100, 3200], pb: [14, 15], ca: [0.6, 0.75], pMin: 0.5, cbMax: 7 },
  { key: "truie_gestante", label: "Truie gestante", species: "porc", em: [2900, 3000], pb: [12, 13.5], ca: [0.75, 0.9], pMin: 0.6, cbMax: 10, cbMin: 6 },
  { key: "truie_allaitante", label: "Truie allaitante", species: "porc", em: [3100, 3200], pb: [16, 17], ca: [0.8, 0.9], pMin: 0.65, cbMax: 6 },
];

export interface MixLine { ing: FeedIngredient; pct: number }

export function mixAnalysis(lines: MixLine[], species: "volaille" | "porc") {
  const total = lines.reduce((t, l) => t + (l.pct > 0 ? l.pct : 0), 0);
  const sum = (f: (i: FeedIngredient) => number | undefined) => lines.reduce((t, l) => t + (l.pct > 0 ? (l.pct * (f(l.ing) ?? 0)) / 100 : 0), 0);
  const em = sum((i) => (species === "volaille" ? i.emVol : i.emPorc));
  const pb = sum((i) => i.pb);
  const cb = sum((i) => i.cb);
  const ca = sum((i) => i.ca);
  const p = sum((i) => i.p);
  const cost = lines.reduce((t, l) => t + (l.pct > 0 && l.ing.price ? (l.pct / 100) * l.ing.price : 0), 0);
  const priced = lines.filter((l) => l.pct > 0).every((l) => !!l.ing.price);
  const warnings: string[] = [];
  for (const l of lines) {
    if (!(l.pct > 0)) continue;
    if (l.ing.ruminantOnly) warnings.push(`${l.ing.name} : réservé aux ruminants.`);
    const max = species === "volaille" ? l.ing.maxVol : l.ing.maxPorc;
    if (max !== undefined && l.pct > max + 1e-9) warnings.push(`${l.ing.name} : ${fmt(l.pct, 1)} %, au-delà du maximum conseillé (${fmt(max, 1)} %).`);
  }
  if (!lines.some((l) => l.pct > 0 && /cmv|premix|prémix/i.test(l.ing.name))) warnings.push("Pas de complément minéral et vitaminé (CMV) : indispensable pour les vitamines, les oligo-éléments et les acides aminés.");
  if (!lines.some((l) => l.pct > 0 && /sel/i.test(l.ing.name))) warnings.push("Pas de sel dans la formule (sauf s'il est déjà dans le CMV).");
  return { total, em, pb, cb, ca, p, cost: priced ? cost : undefined, warnings };
}

/** Écart d'une valeur à une fourchette : -1 trop bas, 0 dans la fourchette, 1 trop haut. */
export const inRange = (v: number, [lo, hi]: [number, number], tol = 0) => (v < lo - tol ? -1 : v > hi + tol ? 1 : 0);

/**
 * Carré de Pearson : part d'une source de protéines (le reste en source d'énergie) pour atteindre
 * la teneur visée en protéines, une fois placées les matières premières fixes.
 * Retourne les pourcentages dans l'aliment complet, ou une explication si c'est impossible.
 */
export function pearson(target: number, energy: FeedIngredient, protein: FeedIngredient, fixed: MixLine[]): { energyPct: number; proteinPct: number } | { error: string } {
  const fixedPct = fixed.reduce((t, l) => t + Math.max(0, l.pct), 0);
  const free = 100 - fixedPct;
  if (free <= 0) return { error: "Les matières premières fixes font déjà 100 % : réduisez-les." };
  const fixedPb = fixed.reduce((t, l) => t + (Math.max(0, l.pct) * (l.ing.pb ?? 0)) / 100, 0);
  const need = target - fixedPb; // points de protéines à apporter par la part libre, dans 100 kg
  const e = energy.pb ?? 0;
  const pr = protein.pb ?? 0;
  if (pr <= e) return { error: "La source de protéines doit être plus riche en protéines que la source d'énergie." };
  const x = ((need * 100) / free - e) / (pr - e); // part de protéine dans la part libre
  if (x < 0) return { error: `Même sans ${protein.name}, la formule dépasse ${fmt(target, 1)} % de protéines.` };
  if (x > 1) return { error: `Même avec seulement ${protein.name}, la formule n'atteint pas ${fmt(target, 1)} % de protéines.` };
  return { proteinPct: x * free, energyPct: (1 - x) * free };
}

function fmt(x: number, d = 1) {
  return x.toLocaleString("fr-FR", { maximumFractionDigits: d });
}
export { fmt as feedFmt };
