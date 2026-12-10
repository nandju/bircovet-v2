import { DEFAULT_CLINIC_USE, injectionPrice } from "./clinicUse";
import type { DemoDB, OpenContainer, Product } from "./types";

/**
 * Rentabilité d'un flacon utilisé en clinique : ce qu'il a coûté (prix d'achat), ce que les injections tirées
 * de ce flacon ont rapporté, la perte à la fermeture et le temps qu'il a duré.
 */
export interface VialResult {
  container: OpenContainer;
  cost: number;
  revenue: number;
  margin: number;
  injections: number;
  /** Jours entre la première utilisation et la fermeture (ou aujourd'hui). */
  days: number;
  wasted: number;
}

const DAY = 864e5;
const daysBetween = (a: string, b: string) => Math.max(0, Math.round((new Date(b.slice(0, 10) + "T12:00:00").getTime() - new Date(a.slice(0, 10) + "T12:00:00").getTime()) / DAY));

/** Recette et nombre d'injections de chaque flacon (au prorata de la quantité tirée). */
function drawsByContainer(db: DemoDB, productId: string) {
  const out = new Map<string, { revenue: number; injections: number }>();
  for (const c of db.consultations)
    for (const a of c.administered ?? []) {
      if (a.productId !== productId || !a.draws?.length || !(a.qty > 0)) continue;
      for (const dr of a.draws) {
        const e = out.get(dr.containerId) ?? { revenue: 0, injections: 0 };
        e.revenue += (a.price * dr.qty) / a.qty;
        e.injections += dr.qty / a.qty;
        out.set(dr.containerId, e);
      }
    }
  return out;
}

export function vialResults(db: DemoDB, p: Product, today: string, establishmentId?: string): VialResult[] {
  const by = drawsByContainer(db, p.id);
  return (db.openContainers ?? [])
    .filter((c) => c.productId === p.id && !c.sealed && (!establishmentId || c.establishmentId === establishmentId))
    .map((c) => {
      const r = by.get(c.id) ?? { revenue: 0, injections: 0 };
      const cost = p.purchasePrice || 0;
      return { container: c, cost, revenue: Math.round(r.revenue), margin: Math.round(r.revenue - cost), injections: Math.round(r.injections * 10) / 10, days: daysBetween(c.firstUseAt ?? c.openedAt, c.closedAt ?? today), wasted: c.wasted ?? 0 };
    })
    .sort((a, b) => b.container.openedAt.localeCompare(a.container.openedAt));
}

/** Prévision pour un flacon plein : injections possibles, recette, marge, et durée au rythme actuel. */
export function vialForecast(p: Product, perDay: number, species?: string) {
  const cu = p.clinicUse ?? DEFAULT_CLINIC_USE;
  const dose = cu.defaultQty && cu.defaultQty > 0 ? cu.defaultQty : 1;
  const injections = Math.floor(cu.perStockUnit / dose);
  const revenue = injections * injectionPrice(cu, species, dose);
  const cost = p.purchasePrice || 0;
  return { injections, revenue, cost, margin: revenue - cost, days: perDay > 0 ? cu.perStockUnit / perDay : Infinity, dose, unit: cu.unit };
}

/** Moyennes sur les flacons terminés. */
export function vialAverages(list: VialResult[]) {
  const done = list.filter((v) => v.container.closedAt);
  if (!done.length) return null;
  const n = done.length;
  return {
    n,
    revenue: Math.round(done.reduce((s, v) => s + v.revenue, 0) / n),
    margin: Math.round(done.reduce((s, v) => s + v.margin, 0) / n),
    days: Math.round(done.reduce((s, v) => s + v.days, 0) / n),
    wastedPct: Math.round((done.reduce((s, v) => s + v.wasted, 0) / done.reduce((s, v) => s + v.container.capacity, 0)) * 100),
  };
}
