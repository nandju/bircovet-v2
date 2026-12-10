import type { Invoice } from "./types";

/**
 * Nom du document de vente : tant qu'aucun numéro FNE n'est saisi, c'est un « Reçu de caisse » ;
 * il devient une « Facture » dès que le numéro de la facture normalisée (FNE) est renseigné.
 */
export function invoiceDocTitle(inv: Pick<Invoice, "kind" | "fneNumber">): string {
  if (inv.kind === "avoir") return "Avoir";
  if (inv.kind === "proforma") return "Facture pro forma";
  return inv.fneNumber?.trim() ? "Facture" : "Reçu de caisse";
}
