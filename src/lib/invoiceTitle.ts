import type { Invoice } from "./types";

/**
 * Nom du document de vente. Tant qu'aucun numéro FNE n'est saisi, ce n'est pas une facture : « Bon de livraison ».
 * Il devient une « Facture » dès que le numéro de la facture normalisée (FNE) est renseigné.
 */
export function invoiceDocTitle(inv: Pick<Invoice, "kind" | "fneNumber"> & { status?: Invoice["status"] }): string {
  if (inv.kind === "avoir") return "Avoir";
  if (inv.kind === "proforma") return "Pro forma";
  return inv.fneNumber?.trim() ? "Facture" : "Bon de livraison";
}

/** Au pluriel, pour les listes et impressions groupées. */
export const invoiceDocTitlePlural = (inv: Pick<Invoice, "kind" | "fneNumber">) => ({ Avoir: "Avoirs", "Pro forma": "Pro forma", Facture: "Factures", "Bon de livraison": "Bons de livraison" })[invoiceDocTitle(inv)] ?? "Documents";
