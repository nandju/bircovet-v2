/**
 * Chiffrage des programmes de prophylaxie : quantités de produits selon l'effectif, coût total et coût par sujet.
 * Seuls les produits PRINCIPAUX comptent et apparaissent sur la fiche du propriétaire ; les équivalents servent
 * en interne quand le produit principal manque en pharmacie.
 */
import {bdAmount,bdValid,bdShots} from "./bandDose";
import { productStock } from "./calc";
import type { DemoDB, ProphylaxisPlan, ProphyProduct, ProphyStepTemplate } from "./types";

export const BASIS_LABEL: Record<ProphyProduct["basis"], string> = {
  par_sujet: "par animal",
  pour_n: "pour n animaux",
  forfait: "au total (forfait)",
};

/** Unités de vente à fournir pour `count` animaux (arrondi à l'unité supérieure : on ne vend pas un demi-flacon). */
export function lineUnits(l: ProphyProduct, count: number): number {
  const n = Math.max(1, Math.round(count || 1));
  if(l.measure)return bdValid(l.measure)?bdAmount(l.measure,n)/l.measure.capacity:0;
  const q = Math.max(0, l.qty || 0);
  if (l.basis === "forfait") return Math.ceil(q - 1e-9);
  if (l.basis === "pour_n") return Math.ceil(n / Math.max(1, l.per || 1) - 1e-9) * Math.ceil(q - 1e-9);
  return Math.ceil(q * n - 1e-9);
}

/** Prix unitaire : figé (programme appliqué) ou prix de vente actuel de la pharmacie (modèle). */
export function linePrice(db: DemoDB, l: ProphyProduct, frozen = false): number | undefined {
  if (frozen && l.unitPrice !== undefined) return l.unitPrice;
  const p = l.productId ? db.products.find((x) => x.id === l.productId) : undefined;
  return p ? p.salePrice : l.unitPrice;
}

export interface CostLine {
  stepId: string;
  stepLabel: string;
  day: number;
  dueDate?: string;
  line: ProphyProduct;
  units: number;
  unit: string;
  unitPrice?: number;
  total: number;
}

export interface ProphyCost {
  lines: CostLine[];
  total: number;
  perSubject: number;
  count: number;
  /** Produits sans prix connu (non comptés). */
  missing: number;
  /** Reste à fournir (actions encore à faire, programme appliqué). */
  remaining: number;
}

type Step = ProphyStepTemplate & { dueDate?: string; status?: string };

export function stepsCost(db: DemoDB, steps: Step[], count: number, frozen = false): ProphyCost {
  const n = Math.max(1, Math.round(count || 1));
  const lines: CostLine[] = [];
  let missing = 0;
  let remaining = 0;
  for (const s of steps) {
    if (s.status === "annule") continue;
    for (const l of s.products ?? []) {
      if (l.role !== "principal") continue;
      const actual=(s as import("./types").ProphyPlanStep).bandUses?.find(x=>x.id===l.id);
      const units = l.measure?.shot!=null?bdShots(l.measure,n,actual):actual&&l.measure?actual.amount/l.measure.capacity:lineUnits(l, n);
      const unitPrice = l.measure?.shot??linePrice(db, l, frozen);
      if (unitPrice === undefined||l.measure&&!bdValid(l.measure)) missing++;
      const total = Math.round((unitPrice ?? 0) * units);
      if (s.status === "a_faire") remaining += total;
      const prod = l.productId ? db.products.find((x) => x.id === l.productId) : undefined;
      lines.push({ stepId: s.id, stepLabel: s.label, day: s.day, dueDate: s.dueDate, line: l, units, unit: l.measure?.shot!=null?"injection(s)":l.unit || prod?.saleUnit || "unité", unitPrice, total });
    }
  }
  const total = lines.reduce((x, l) => x + l.total, 0);
  return { lines, total, perSubject: Math.round(total / n), count: n, missing, remaining };
}

export const planCost = (db: DemoDB, p: ProphylaxisPlan) => stepsCost(db, p.steps, p.count ?? 1, true);

/** Stock disponible d'un produit de la pharmacie (établissement courant). */
export const stockOf = (db: DemoDB, l: ProphyProduct, establishmentId?: string, today?: string) => (l.productId ? productStock(db, l.productId, establishmentId, today) : undefined);

/**
 * Équivalents connus d'un article : ceux qu'un vétérinaire a notés à côté de ce produit dans les programmes
 * de prophylaxie (modèles et programmes appliqués). Sert à la pharmacie quand l'article manque.
 */
export function equivalentsOf(db: DemoDB, productId: string): { productId?: string; name: string; note?: string }[] {
  const seen = new Map<string, { productId?: string; name: string; note?: string }>();
  const steps: ProphyStepTemplate[] = [...(db.prophylaxisPrograms ?? []).filter((p) => p.active).flatMap((p) => p.steps), ...(db.prophylaxisPlans ?? []).filter((p) => p.status === "en_cours").flatMap((p) => p.steps)];
  for (const s of steps) {
    const lines = s.products ?? [];
    if (!lines.some((l) => l.role === "principal" && l.productId === productId)) continue;
    for (const l of lines) if (l.role === "equivalent" && l.productId !== productId) seen.set(l.productId ?? `txt:${l.name.toLowerCase()}`, { productId: l.productId, name: l.name, note: l.note });
  }
  return [...seen.values()];
}
