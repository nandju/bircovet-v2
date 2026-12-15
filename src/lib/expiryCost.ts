/**
 * Coût des périmés et des pertes, au prix d'achat des lots (unitCost).
 * - périmés encore en stock : bloqués, à sortir (destruction ou retour fournisseur) ;
 * - à risque : lots qui périment dans l'horizon choisi ;
 * - pertes sorties : mouvements « perte » de la période (périmé, casse, perdu…).
 */
import { addDays, daysBetween } from "./format";
import type { DemoDB, StockLot, StockMovement } from "./types";

export interface LotValue {
  lot: StockLot;
  qty: number;
  value: number;
  days: number; // jours jusqu'à la péremption (négatif si périmé)
}

export interface LossRow {
  mv: StockMovement;
  qty: number;
  unitCost: number;
  value: number;
  expired: boolean; // motif ou date : perte due à la péremption
}

const EXPIRY_WORDS = /p[ée]rim|expir|date d[ée]pass/i;

export function lotValue(lot: StockLot, today: string): LotValue {
  return { lot, qty: lot.qtyAvailable, value: Math.round(lot.qtyAvailable * (lot.unitCost || 0)), days: daysBetween(today, lot.expiryDate) };
}

export function expiryCost(db: DemoDB, opts: { today: string; est?: string; from: string; to: string; horizonDays?: number }) {
  const { today, est } = opts;
  const here = (l: StockLot) => !est || l.establishmentId === est;
  const expired = db.lots
    .filter((l) => here(l) && l.qtyAvailable > 0 && (l.status === "perime" || l.expiryDate < today))
    .map((l) => lotValue(l, today))
    .sort((a, b) => b.value - a.value);
  const horizon = addDays(today, opts.horizonDays ?? 90);
  const atRisk = db.lots
    .filter((l) => here(l) && l.qtyAvailable > 0 && l.status !== "perime" && l.expiryDate >= today && l.expiryDate <= horizon)
    .map((l) => lotValue(l, today))
    .sort((a, b) => a.days - b.days);
  const lotById = new Map(db.lots.map((l) => [l.id, l]));
  const losses: LossRow[] = db.movements
    .filter((m) => m.type === "perte" && m.qty < 0 && m.date.slice(0, 10) >= opts.from && m.date.slice(0, 10) <= opts.to && (!est || m.establishmentId === est))
    .map((mv) => {
      const lot = lotById.get(mv.lotId);
      const unitCost = lot?.unitCost ?? 0;
      const qty = Math.abs(mv.qty);
      return { mv, qty, unitCost, value: Math.round(qty * unitCost), expired: EXPIRY_WORDS.test(mv.note ?? "") || (!!lot && lot.expiryDate <= mv.date.slice(0, 10)) };
    })
    .sort((a, b) => b.mv.date.localeCompare(a.mv.date));
  const sum = (xs: { value: number }[]) => xs.reduce((t, x) => t + x.value, 0);
  // Par article : ce qui coûte le plus (pertes de la période + périmés encore en stock).
  const byProduct = new Map<string, { productId: string; lost: number; blocked: number }>();
  const bump = (productId: string, k: "lost" | "blocked", v: number) => {
    const r = byProduct.get(productId) ?? { productId, lost: 0, blocked: 0 };
    r[k] += v;
    byProduct.set(productId, r);
  };
  losses.forEach((l) => bump(l.mv.productId, "lost", l.value));
  expired.forEach((e) => bump(e.lot.productId, "blocked", e.value));
  return {
    expired,
    atRisk,
    losses,
    totals: {
      blocked: sum(expired),
      atRisk: sum(atRisk),
      lost: sum(losses),
      lostExpired: sum(losses.filter((l) => l.expired)),
    },
    byProduct: [...byProduct.values()].sort((a, b) => b.lost + b.blocked - (a.lost + a.blocked)),
  };
}
