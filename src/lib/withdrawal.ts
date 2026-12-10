import { addDays } from "./format";
import { baseMolecules, norm, speciesFromPatient } from "./pharma/model";
import { daysFromDuration } from "./treatments";
import type { DemoDB } from "./types";

/**
 * Délais d'attente à remettre à l'éleveur après un traitement : jusqu'à quand la viande, le lait (ou les œufs)
 * des animaux traités ne doivent pas être consommés ni vendus.
 * Source : la fiche produit de la clinique (RCP local). À défaut, le texte du formulaire, signalé « à vérifier ».
 */
export interface WithdrawalRow {
  product: string;
  /** Dernier jour de traitement. */
  endDate: string;
  meatDays?: number;
  milkDays?: number;
  meatUntil?: string;
  milkUntil?: string;
  /** Texte du formulaire quand la fiche produit n'a pas de délai chiffré. */
  formularyText?: string;
}

export function withdrawalRows(db: DemoDB, treatments: { product: string; productId?: string; duration?: string }[], startDate: string, species: string): WithdrawalRow[] {
  const mols = baseMolecules();
  const sp = speciesFromPatient(species);
  const rows: WithdrawalRow[] = [];
  for (const t of treatments) {
    if (!t.product.trim()) continue;
    const p = t.productId ? db.products.find((x) => x.id === t.productId) : undefined;
    // « 5 jours », ou une reprise « à renouveler à J3 » : le dernier jour d'administration compte.
    const repeat = Math.max(0, ...[...(t.duration ?? "").matchAll(/\bj\s?(\d{1,3})\b/gi)].map((m) => Number(m[1])));
    const days = Math.max(daysFromDuration(t.duration) ?? 1, repeat);
    const endDate = addDays(startDate.slice(0, 10), days - 1);
    // Le délai court à partir du lendemain de la dernière administration.
    const meatDays = p?.withdrawalMeatDays;
    const milkDays = p?.withdrawalMilkDays;
    if (meatDays != null || milkDays != null) {
      rows.push({ product: p?.brandName ?? p?.name ?? t.product, endDate, meatDays, milkDays, meatUntil: meatDays != null ? addDays(endDate, meatDays) : undefined, milkUntil: milkDays != null ? addDays(endDate, milkDays) : undefined });
      continue;
    }
    const hay = norm(`${t.product} ${p?.activeIngredient ?? ""}`);
    const m = mols.find((x) => [x.name, ...x.synonyms].some((n) => n.length >= 5 && hay.includes(norm(n))));
    const fiche = m?.fiches.find((f) => f.withdrawal && (!sp || f.species.includes(sp))) ?? m?.fiches.find((f) => f.withdrawal);
    if (fiche?.withdrawal) rows.push({ product: p?.brandName ?? p?.name ?? t.product, endDate, formularyText: fiche.withdrawal });
  }
  return rows;
}
