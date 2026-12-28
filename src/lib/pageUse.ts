import { navEntryForPath } from "./navData";

/**
 * Pages utilisées : par mois et par page du menu, des nombres seulement (ouvertures, enregistrements, refus).
 * Comptées d'abord sur l'appareil, puis versées dans les données de la clinique toutes les 10 minutes environ.
 * Jamais un nom, une recherche, une fiche ouverte ni un contenu.
 */
export interface PageCount { n: number; s: number; e: number }
export interface PageUseMonth { month: string; pages: Record<string, PageCount & { who: string[] }> }
export type PageUseBuffer = Record<string, Record<string, PageCount>>;

const KEY = "cliva.pageuse";
let current: string | null = null;
let enabled = true;
export const setPageUseEnabled = (on: boolean) => { enabled = on; };

export const pageOf = (pathname: string) => (pathname === "/" ? "/" : navEntryForPath(pathname));
export function readPageUse(): PageUseBuffer {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as PageUseBuffer; } catch { return {}; }
}
export function clearPageUse() {
  try { localStorage.removeItem(KEY); } catch { /* stockage indisponible */ }
}
function add(page: string | null, k: keyof PageCount) {
  if (!enabled || !page) return;
  const b = readPageUse(), m = new Date().toISOString().slice(0, 7);
  const c = ((b[m] ??= {})[page] ??= { n: 0, s: 0, e: 0 });
  c[k]++;
  try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* stockage indisponible : non compté */ }
}
/** Une page du menu vient d'être ouverte (passer d'une fiche à l'autre dans la même page ne compte qu'une fois). */
export function countPage(pathname: string) {
  const p = pageOf(pathname);
  if (p === current) return;
  current = p;
  add(p, "n");
}
/** Une action demandée par la personne a été enregistrée (ok) ou refusée. */
export const countAction = (ok: boolean) => add(current, ok ? "s" : "e");
