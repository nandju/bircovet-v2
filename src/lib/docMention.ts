/**
 * v114 : mention « Document édité avec Cliva » au pied des documents.
 * - abonnement sans la fonction « Documents à votre seule marque » (ou échu) : mention toujours imprimée ;
 * - abonnement qui la comprend : mention retirée, la direction peut la remettre ;
 * - sans licence installée (usage propre de l'éditeur) : imprimée, la direction peut la retirer.
 */
import { activeFeatures } from "./licence";
import type { Settings } from "./types";

export function clivaMention(s: Pick<Settings, "licence" | "docTemplate" | "revokedLicenceIds">, today: string): { show: boolean; canHide: boolean } {
  const canHide = activeFeatures(s.licence?.payload, today, s.revokedLicenceIds).has("marque_seule");
  return { canHide, show: !canHide || (s.docTemplate?.clivaMention ?? !s.licence) };
}
export const MENTION_TEXT = "Document édité avec Cliva";
