/** v139 : visite express de ferme. Soins de groupe, produits laissés, ordonnance et transport en une saisie. */
import { invoiceBalance, invoiceTotal } from "./calc";
import { formatDate, formatXOF } from "./format";
import { contentPerUnit, dosesPerUnit } from "./services/vaccinationService";
import type { DemoDB, Farm, FarmVisit, ID, Product } from "./types";

export type FarmWorkKind = "vaccination" | "deparasitage" | "traitement";
export const WORK_LABEL: Record<FarmWorkKind, string> = { vaccination: "Vaccination", deparasitage: "Déparasitage", traitement: "Traitement" };
export const FARM_SPECIES = ["Bovin", "Ovin", "Caprin", "Porcin", "Volaille", "Lapin", "Équidé", "Poisson"];

/** Lien entre la visite et sa facture ; `todo` : compte rendu à compléter. */
export interface FarmVisitExpress { invoiceId: ID; orderId?: ID; ref?: string; todo: boolean }

const isVaccine = (p: Product) => p.category === "vaccin";
/** Contenu d'un flacon : réglage « usage en clinique », sinon doses ou volume lus dans le nom. */
export function unitContent(p: Product): { qty: number; unit: string } {
  if (isVaccine(p)) return { qty: dosesPerUnit(p), unit: "dose" };
  if (p.clinicUse && p.clinicUse.perStockUnit > 0) return { qty: p.clinicUse.perStockUnit, unit: p.clinicUse.unit };
  return contentPerUnit(p) ?? { qty: NaN, unit: "ml" };
}

export const headsText = (n: number, species: string) => `${n.toLocaleString("fr-FR")} ${species.toLowerCase()}${n > 1 && !/[sx]$/i.test(species) ? "s" : ""}`;
/** « Vaccination PPR » et non « Vaccination Vaccin PPR ». */
export const workName = (kind: FarmWorkKind, name: string) => `${WORK_LABEL[kind]} ${kind === "vaccination" ? name.replace(/^vaccin\s+(contre\s+(la|le|l'|les)?\s*)?/i, "") : name}`.trim();

/** Visites express dont le compte rendu reste à écrire, la plus ancienne d'abord. */
export const farmVisitsTodo = (db: Pick<DemoDB, "farms">): { farm: Farm; visit: FarmVisit }[] =>
  db.farms.flatMap((farm) => farm.visits.filter((v) => v.express?.todo).map((visit) => ({ farm, visit }))).sort((a, b) => a.visit.date.localeCompare(b.visit.date));

/** Message à l'éleveur : ce qui a été fait, les délais, la facture. */
export function farmVisitText(db: DemoDB, farm: Farm, visit: FarmVisit): string {
  const owner = db.clients.find((c) => c.id === farm.clientId)?.name ?? "", inv = db.invoices.find((i) => i.id === visit.express?.invoiceId);
  const out = [`Bonjour ${owner},`, `Voici le résumé de la visite du ${formatDate(visit.date)} (${farm.name}).`, "", visit.report];
  if (inv) { const rest = invoiceBalance(db, inv); out.push("", `Facture ${inv.code} : ${formatXOF(invoiceTotal(inv))}${rest > 0 ? `, reste à payer ${formatXOF(rest)}` : ", payée"}.`); }
  return out.join("\n");
}
