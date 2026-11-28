/**
 * Reconditionnement : suivi de la marge d'un conditionnement ouvert et vendu au détail.
 * La « passerelle » compare ce que rapportent les unités vendues au prix du conditionnement entier :
 * une fois ce prix atteint, tout ce qui se vend en plus est le gain du reconditionnement.
 * Chaque vente au détail reste une vente normale (facturée comme les autres) : ce suivi est interne.
 */
import type { DemoDB, Product, Repackaging } from "./types";

export interface RepackStats {
  op: Repackaging;
  parent?: Product;
  child?: Product;
  /** Unités vendues sur facture et chiffre d'affaires net qu'elles ont rapporté. */
  soldUnits: number;
  revenue: number;
  /** Autres sorties (soins, administration) et pertes. */
  otherUnits: number;
  lostUnits: number;
  remaining: number;
  /** Coût d'achat des conditionnements ouverts. */
  cost: number;
  /** Prix de vente des conditionnements entiers : le seuil à atteindre. */
  target: number;
  progress: number;
  reachedAt?: string;
  /** Marge réalisée (recettes − coût) et gain par rapport à une vente entière (recettes − seuil). */
  margin: number;
  gainVsWhole: number;
  /** Si tout est vendu au prix de détail actuel. */
  potentialRevenue: number;
  potentialGain: number;
  done: boolean;
}

const net = (unitPrice: number, discountPct: number) => unitPrice * (1 - discountPct / 100);

export function repackStats(db: DemoDB, op: Repackaging): RepackStats {
  const parent = db.products.find((p) => p.id === op.parentProductId);
  const child = db.products.find((p) => p.id === op.childProductId);
  const lot = db.lots.find((l) => l.id === op.childLotId);
  const moves = db.movements.filter((m) => m.lotId === op.childLotId && m.qty < 0).sort((a, b) => a.date.localeCompare(b.date));
  let soldUnits = 0;
  let revenue = 0;
  let otherUnits = 0;
  let lostUnits = 0;
  let reachedAt: string | undefined;
  const target = op.parentQty * op.parentSalePrice;
  for (const m of moves) {
    const q = -m.qty;
    if (m.type === "perte" || m.type === "correction" || m.type === "inventaire" || m.type === "retour_fournisseur") {
      lostUnits += q;
      continue;
    }
    const inv = m.ref?.kind === "facture" ? db.invoices.find((i) => i.id === m.ref!.id) : undefined;
    const line = inv && inv.status !== "annulee" ? inv.lines.find((l) => l.productId === op.childProductId) : undefined;
    if (!line) {
      otherUnits += q;
      continue;
    }
    soldUnits += q;
    revenue += Math.round(q * net(line.unitPrice, line.discountPct));
    if (!reachedAt && revenue >= target) reachedAt = m.date;
  }
  const remaining = lot?.qtyAvailable ?? 0;
  const cost = Math.round(op.parentQty * op.parentUnitCost);
  const salePrice = child?.salePrice ?? op.childSalePrice;
  const potentialRevenue = revenue + remaining * salePrice;
  return {
    op,
    parent,
    child,
    soldUnits,
    revenue,
    otherUnits,
    lostUnits,
    remaining,
    cost,
    target,
    progress: target > 0 ? revenue / target : 0,
    reachedAt,
    margin: revenue - cost,
    gainVsWhole: revenue - target,
    potentialRevenue,
    potentialGain: potentialRevenue - target,
    done: remaining === 0,
  };
}

export const allRepackStats = (db: DemoDB) => (db.repackagings ?? []).map((op) => repackStats(db, op)).sort((a, b) => b.op.date.localeCompare(a.op.date));

/** Projection avant d'ouvrir : ce que rapporte le détail par rapport au conditionnement entier. */
export function repackProjection(parent: Pick<Product, "salePrice" | "purchasePrice">, perParent: number, childSalePrice: number) {
  const whole = parent.salePrice;
  const detail = perParent * childSalePrice;
  return {
    whole,
    detail,
    gain: detail - whole,
    gainPct: whole > 0 ? (detail - whole) / whole : 0,
    /** Unités à vendre pour retrouver le prix du conditionnement entier. */
    unitsToTarget: childSalePrice > 0 ? Math.ceil(whole / childSalePrice) : Infinity,
    unitCost: perParent > 0 ? parent.purchasePrice / perParent : 0,
  };
}

export function repackTotals(stats: RepackStats[]) {
  return stats.reduce(
    (t, s) => ({ cost: t.cost + s.cost, target: t.target + s.target, revenue: t.revenue + s.revenue, gain: t.gain + Math.max(0, s.gainVsWhole), reached: t.reached + (s.reachedAt ? 1 : 0), open: t.open + (s.done ? 0 : 1) }),
    { cost: 0, target: 0, revenue: 0, gain: 0, reached: 0, open: 0 },
  );
}
