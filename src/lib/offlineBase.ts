// Instantané « __base » attaché aux opérations exécutées HORS LIGNE.
//
// Quand une action modifie une fiche pendant une coupure, on joint à
// l'opération la valeur de la fiche TELLE QUE VUE sur la copie locale.
// Le serveur compare, champ par champ : si la fiche a changé entre-temps
// sur un autre poste pour un champ que l'opération touche aussi → conflit
// (l'utilisateur choisit ensuite : renvoyer sa version ou abandonner).
//
// `__offline` signale au serveur que l'op vient du travail hors ligne
// (ex. : un RDV sur un créneau pris entre-temps est accepté mais signalé).
import type { DemoDB } from "./types";

export const OFFLINE_FLAG = "__offline";
export const BASE_KEY = "__base";

export interface BaseRef {
  /** Clé de collection de DemoDB (clients, patients, appointments…). */
  k: string;
  id: string;
  /** Fiche telle que vue au moment de la saisie hors ligne. */
  snap: unknown;
}

/** Cherche l'entité d'id `v` dans les collections de l'état (par id). */
function findEntity(db: DemoDB, id: string): { k: string; e: unknown } | null {
  for (const k of Object.keys(db) as (keyof DemoDB)[]) {
    const coll = db[k];
    if (!Array.isArray(coll)) continue;
    const e = (coll as { id?: unknown }[]).find((x) => x?.id === id);
    if (e) return { k: k as string, e };
  }
  return null;
}

/**
 * Ajoute `__offline` + `__base` à l'input d'une opération exécutée hors
 * ligne : un instantané par champ d'identifiant (`id`, `clientId`,
 * `patientId`, `invoiceId`…) trouvé dans la copie locale. Les créations
 * (pas d'id référencé) n'ont pas de base — rien à comparer.
 */
export function withOfflineMarks(db: DemoDB, input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const base: Record<string, BaseRef> = {};
  for (const [field, v] of Object.entries(input)) {
    if (typeof v !== "string" || (field !== "id" && !field.endsWith("Id"))) continue;
    const found = findEntity(db, v);
    if (found) base[field] = { k: found.k, id: v, snap: found.e };
  }
  return { ...(input as Record<string, unknown>), [OFFLINE_FLAG]: true, ...(Object.keys(base).length ? { [BASE_KEY]: base } : {}) };
}
