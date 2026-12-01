// Marquage « provisoire » des fiches créées pendant le travail hors ligne.
//
// Hors ligne, les numéros (CLI-, FAC-, …) sont tirés des compteurs de la
// COPIE LOCALE : ils peuvent différer de ceux que le serveur attribuera au
// rejeu de la file (les compteurs vivent dans l'état partagé). Pour éviter
// toute méprise, les fiches créées hors ligne portent un numéro préfixé
// « PROV- » ; la copie est remplacée par l'état du serveur dès la
// synchronisation, et les numéros définitifs apparaissent alors.
// Aucun service ne recherche une fiche par son code : le préfixe est
// purement visuel et sans risque pour le rejeu (l'input envoyé contient
// les données saisies, jamais le code local).
import type { DemoDB } from "./types";

export const PROV_PREFIX = "PROV-";

type WithId = { id?: unknown };

/** Champs « numéro » marqués (code quasi universel ; number pour le peu qui en a). */
const NUMBER_FIELDS = ["code", "number"] as const;

/**
 * Préfixe « PROV- » le numéro des entités AJOUTÉES entre `prev` et `next`,
 * collection par collection (par id — même principe que la différence S7).
 * Les entités existantes (même modifiées) gardent leur numéro serveur.
 */
export function markProvisional(prev: DemoDB, next: DemoDB): DemoDB {
  let out = next;
  for (const key of Object.keys(next) as (keyof DemoDB)[]) {
    const before = prev[key];
    const after = next[key];
    if (!Array.isArray(before) || !Array.isArray(after)) continue;
    const known = new Set((before as WithId[]).map((e) => e?.id));
    let changed = false;
    const marked = (after as unknown as Record<string, unknown>[]).map((e) => {
      if (!e || known.has(e.id)) return e;
      let row = e;
      for (const f of NUMBER_FIELDS) {
        const v = row[f];
        if (typeof v === "string" && v && !v.startsWith(PROV_PREFIX)) {
          if (row === e) row = { ...e };
          row[f] = PROV_PREFIX + v;
          changed = true;
        }
      }
      return row;
    });
    if (changed) {
      if (out === next) out = { ...next };
      (out as unknown as Record<string, unknown>)[key] = marked;
    }
  }
  return out;
}

/** La fiche porte-t-elle un numéro provisoire (créée hors ligne) ? */
export const isProvisional = (e: object): boolean => {
  const r = e as Record<string, unknown>;
  return NUMBER_FIELDS.some((f) => typeof r[f] === "string" && (r[f] as string).startsWith(PROV_PREFIX));
};
