/**
 * v116 : composition des aliments, table Ciqual 2025 de l'Anses (3 484 aliments, 74 constituants, pour 100 g).
 * Les valeurs sont celles du fichier : « < x » (sous le seuil mesurable) et « traces » restent affichés ainsi et
 * comptent pour zéro dans un calcul ; une case vide veut dire « non mesuré », jamais « zéro ».
 */
import { normalize } from "../format";

export type CiqualCol = [key: string, label: string, unit: string, group: string];
export type CiqualRow = [code: string, name: string, group: number, sub: number, sci: string, values: string];
export interface CiqualFile { version: string; groups: string[]; cols: CiqualCol[]; foods: CiqualRow[] }

export interface CiqualFood { code: string; name: string; group: string; sub: string; sci: string; search: string; row: string }
export interface Ciqual { version: string; cols: CiqualCol[]; groups: string[]; foods: CiqualFood[]; byCode: Map<string, CiqualFood>; index: Record<string, number> }

export const CIQUAL_SOURCE = "Anses. 2025. Table de composition nutritionnelle des aliments Ciqual (version du 3 novembre 2025). https://ciqual.anses.fr/";
export const CIQUAL_NOTE = "Table faite pour l'alimentation humaine : elle ne donne ni la taurine, ni la choline, ni les acides aminés.";

export function buildCiqual(f: CiqualFile): Ciqual {
  const foods = f.foods.map(([code, name, g, s, sci, row]) => ({ code, name, group: f.groups[g]!, sub: f.groups[s]!, sci, search: normalize(`${name} ${sci}`), row }));
  return {
    version: f.version,
    cols: f.cols,
    groups: [...new Set(foods.map((x) => x.group))].sort((a, b) => a.localeCompare(b, "fr")),
    foods,
    byCode: new Map(foods.map((x) => [x.code, x])),
    index: Object.fromEntries(f.cols.map((c, i) => [c[0], i])),
  };
}

let cache: Promise<Ciqual> | undefined;
export function loadCiqual(): Promise<Ciqual> {
  cache ??= import("./data").then(async (m) => buildCiqual(await m.default));
  cache.catch(() => (cache = undefined));
  return cache;
}

/** Valeur telle qu'écrite : « 12.3 », « <0.5 », « t » (traces) ou « » (non mesuré). */
export const rawOf = (c: Ciqual, f: CiqualFood, key: string): string => f.row.split(";")[c.index[key] ?? -1] ?? "";
/** Valeur pour le calcul : traces et « < x » comptent zéro ; undefined si non mesuré. */
export const numOf = (raw: string): number | undefined => (raw === "" ? undefined : raw === "t" || raw[0] === "<" ? 0 : Number(raw));
/** Teneur maximale possible d'une valeur « < x » ; 0 sinon. */
export const ceilOf = (raw: string): number => (raw[0] === "<" ? Number(raw.slice(1)) : 0);
const fr = (x: string) => Number(x).toLocaleString("fr-FR", { maximumFractionDigits: 3 });
export const showOf = (raw: string): string => (raw === "" ? "—" : raw === "t" ? "traces" : raw[0] === "<" ? `< ${fr(raw.slice(1))}` : fr(raw));

/* ---------------- Aliments dangereux pour le chien et le chat ---------------- */

export type Danger = "toxique" | "prudence";
export interface FoodFlag { level: Danger; why: string }
export const DANGER_SOURCE = "Cortinovis et Caloni, « Household Food Items Toxic to Dogs and Cats », Frontiers in Veterinary Science, 2016 ; Merck Veterinary Manual ; ASPCA.";

/** `not` : passages du nom ignorés avant la recherche (« noix de coco », « huile de pépins de raisin »…). */
const RULES: { re: RegExp; not?: RegExp; level: Danger; why: string }[] = [
  { re: /\b(oignons?|echalotes?|poireaux?|ciboulettes?|ciboules?|cives?|ail|aulx|aioli)\b/, level: "toxique", why: "Ail, oignon, poireau, ciboulette : détruisent les globules rouges, même cuits ou secs." },
  { re: /\b(raisins?|sultanines?)\b/, not: /pepins? de raisins?/g, level: "toxique", why: "Raisin frais ou sec : insuffisance rénale possible, sans dose sûre connue." },
  { re: /(chocolat|cacao)/, not: /beurre de cacao/g, level: "toxique", why: "Chocolat et cacao : théobromine et caféine, toxiques pour le cœur et les nerfs." },
  { re: /\b(cafes?|the|thes|mate|guarana|cola|cafeine|energisante?s?|cappuccino|espresso|expresso|tiramisu)\b/, level: "toxique", why: "Caféine : excitation, troubles du rythme, convulsions." },
  { re: /macadamia/, level: "toxique", why: "Noix de macadamia : faiblesse et tremblements chez le chien." },
  { re: /(xylitol|edulcor|chewing|gomme a macher)/, not: /sans edulcorants?/g, level: "toxique", why: "Édulcorants : xylitol possible, hypoglycémie et atteinte du foie chez le chien. Vérifiez l'étiquette." },
  { re: /\bhoublon\b/, level: "toxique", why: "Houblon : hyperthermie grave décrite chez le chien." },
  { re: /\bpate a (pain|pizza)\b.*\bcrue?\b/, level: "toxique", why: "Pâte levée crue : gonfle dans l'estomac et produit de l'alcool." },
  { re: /levure de boulanger/, level: "prudence", why: "Levure vivante : à ne pas donner crue." },
  { re: /\b(avocats?|guacamole)\b/, not: /huile d'avocat/g, level: "prudence", why: "Avocat : persine et noyau, à éviter." },
  { re: /\bfoies?\b/, level: "prudence", why: "Foie : très riche en vitamine A, en petite quantité seulement." },
  { re: /\b(noix|noisettes?|amandes?|pistaches?|cacahuetes?|arachides?|cajou)\b/, not: /(^(veau|boeuf|porc|pecten|petoncle)\b.*|noix de saint.*|huiles?[^,]*|noix de coco.*|coco.*|pomme de terre noisettes?|pommes? noisettes?|saint.jacques.*|noix de (veau|jambon|porc|boeuf|muscade)|muscade)/g, level: "prudence", why: "Fruits à coque : très gras, risque de pancréatite et d'étouffement." },
  { re: /(macedoine|cocktail|salade) .*de fruits|^cocktail.*fruits|multifruit/, not: /raisin.*/g, level: "prudence", why: "Mélange de fruits : peut contenir du raisin, toxique. Vérifiez la composition." },
  { re: /muscade/, level: "prudence", why: "Muscade : à éviter dans la ration." },
];
/** Recettes et produits préparés : l'oignon, l'ail ou le sel n'apparaissent pas toujours dans le nom. */
const PREPARED = new Set(["entrées et plats composés", "charcuteries et alternatives végétales", "sauces", "soupes", "aides culinaires", "condiments", "biscuits apéritifs", "petits pots salés et plats infantiles", "produits à base de poissons et produits de la mer", "tartinables végétariens"]);

export function flagsOf(c: Ciqual, f: CiqualFood): FoodFlag[] {
  const out: FoodFlag[] = [];
  const bare = normalize(f.name).replace(/\bsans (oignon|ail|chocolat)s?\b/g, " ");
  for (const r of RULES) if (r.re.test(r.not ? bare.replace(r.not, " ") : bare)) out.push({ level: r.level, why: r.why });
  // Le pain levé garde environ 1 % d'alcool : on ne signale qu'au-delà.
  if ((numOf(rawOf(c, f, "alcool")) ?? 0) > 1.2) out.push({ level: "toxique", why: "Alcool : dépression nerveuse, coma." });
  const toxic = () => out.some((x) => x.level === "toxique");
  if (!toxic() && (numOf(rawOf(c, f, "polyols")) ?? 0) > 1 && f.group === "produits sucrés") out.push({ level: "prudence", why: "Contient des polyols : vérifiez l'absence de xylitol sur l'étiquette." });
  if (!toxic() && (PREPARED.has(f.group) || PREPARED.has(f.sub))) out.push({ level: "prudence", why: "Produit préparé : peut contenir oignon, ail, sel ou épices. Vérifiez la recette." });
  if ((numOf(rawOf(c, f, "sel")) ?? 0) >= 1.5) out.push({ level: "prudence", why: "Aliment très salé." });
  return out;
}
export const worstFlag = (l: FoodFlag[]): Danger | undefined => (l.some((x) => x.level === "toxique") ? "toxique" : l.length ? "prudence" : undefined);

/* ---------------- Recherche ---------------- */

export function searchCiqual(c: Ciqual, q: string, group = ""): CiqualFood[] {
  const words = normalize(q).split(/[\s,;]+/).filter((w) => w.length > 1).map((w) => (w.length > 3 ? w.replace(/[sx]$/, "") : w));
  const pool = group ? c.foods.filter((f) => f.group === group) : c.foods;
  if (!words.length) return pool;
  const count = (f: CiqualFood) => words.filter((w) => f.search.includes(w)).length;
  let hits = pool.filter((f) => count(f) === words.length);
  // Rien avec tous les mots (« poulet filet cuit ») : on montre ceux qui en ont le plus.
  if (!hits.length && words.length > 1) {
    const best = Math.max(...pool.map(count));
    hits = best ? pool.filter((f) => count(f) === best && f.search.includes(words[0]!)) : [];
  }
  const first = new RegExp(`\\b${words[0]!.replace(/[^a-z0-9]/g, ".")}`);
  // D'abord les noms qui commencent par le mot cherché, puis les plus courts (aliments simples avant recettes).
  const rank = (f: CiqualFood) => (f.search.startsWith(words[0]!) ? 0 : first.test(f.search) ? 1 : 2) + (PREPARED.has(f.group) ? 0.5 : 0);
  return hits.sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length || a.name.localeCompare(b.name, "fr"));
}

/** Constituants montrés et exportés par défaut ; « tous » donne les 74. */
export const MAIN_COLS = ["kcal", "eau", "prot", "lip", "gluc", "fibres", "cendres", "ca", "p", "na", "k", "mg", "fe", "zn", "cu", "i", "se", "va", "vd", "ve", "la", "ala"];
