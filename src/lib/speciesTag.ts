import { HERD } from "./farmProfile";
import { guideKey } from "./prophyGuide";
import type { ProphylaxisProgram } from "./types";
import { normalize } from "./format";

/**
 * v135 : une fiche, un protocole ou un modèle peut viser une espèce, plusieurs, ou toutes (liste vide).
 * Même règle partout : une fiche commune à toutes les espèces convient à chaque espèce.
 */
export const TAG_SPECIES: string[] = ["Chien", "Chat", "NAC", ...HERD];
/** Filtre « seulement ce qui est commun à toutes les espèces ». */
export const COMMON = "*";

const NAC = /^nac$|oiseau|perroquet|perruche|canari|tortue|reptile|serpent|iguane|gecko|rongeur|hamster|cobaye|cochon d.inde|furet|lapin|chinchilla|souris|\brat\b|herisson/;
const isNac = (x: string) => NAC.test(normalize(x));
const key = (x: string) => { const k = guideKey(x); return k === "Autre" ? normalize(x) : k; };
const same = (a: string, b: string) => key(a) === key(b) || (/^nac$/i.test(a) && isNac(b)) || (/^nac$/i.test(b) && isNac(a));

/** La fiche convient-elle à cette espèce ? Liste vide ou absente : toutes les espèces. */
export const fitsSpecies = (list: string[] | undefined, species?: string) => !species || !list?.length || list.some((x) => same(x, species));
/** Filtre des écrans : "" = tout voir, COMMON = fiches communes, sinon l'espèce choisie. */
export const passesFilter = (list: string[] | undefined, filter: string) => (filter === COMMON ? !list?.length : fitsSpecies(list, filter));
/** Le plus précis d'abord : une seule espèce, puis plusieurs, puis toutes. */
export const speciesRank = (list?: string[]) => (list?.length ? list.length : 99);
export const bySpecies = <T>(items: T[], get: (x: T) => string[] | undefined, filter: string) => (filter ? items.map((x, i) => ({ x, i })).sort((a, b) => speciesRank(get(a.x)) - speciesRank(get(b.x)) || a.i - b.i).map((y) => y.x) : items);
export const speciesText = (list?: string[]) => (list?.length ? list.join(", ") : "Toutes les espèces");
export const cleanSpecies = (list?: string[]) => [...new Set((list ?? []).map((x) => x.trim()).filter(Boolean))].slice(0, 20);

/** Espèces d'un modèle de prophylaxie. Les modèles d'avant n'en ont qu'une (« Autre » : toutes). */
export function programSpecies(p: Pick<ProphylaxisProgram, "species" | "speciesList"> & { id?: string }): string[] {
  if (p.speciesList) return p.speciesList;
  if (p.id === "pgm-pr") return ["Ovin", "Caprin"]; // modèle fourni « Ovins et caprins »
  return p.species === "Autre" ? [] : [p.species];
}
