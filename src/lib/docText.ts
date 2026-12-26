/** v115 : textes de démonstration livrés avec les premières versions, à ne plus jamais imprimer ni reprendre. */
import type { Settings } from "./types";

const OLD_FOOTER = /^D[ÉE]MONSTRATION\s*[—-]\s*SANS VALEUR FISCALE/i;

/** Mention libre du pied de document ; l'ancien texte de démonstration compte comme vide. */
export const footerText = (s: Pick<Settings, "documentFooter">): string => {
  const t = s.documentFooter?.trim() ?? "";
  return OLD_FOOTER.test(t) ? "" : t;
};

/** « DEMO-FAC » → « FAC ». Le numéro continue ; les documents déjà émis gardent leur code. */
export const cleanPrefix = (prefix: string): string => prefix.replace(/^DEMO-/i, "") || prefix;
