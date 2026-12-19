/**
 * Reconditionnement : suivi de la marge d'un conditionnement ouvert et vendu au détail.
 * La « passerelle » compare ce que rapportent les unités vendues au prix du conditionnement entier :
 * une fois ce prix atteint, tout ce qui se vend en plus est le gain du reconditionnement.
 * Chaque vente au détail reste une vente normale (facturée comme les autres) : ce suivi est interne.
 */
import type { DemoDB, Product, Repackaging } from "./types";

export interface RepackDelivery {
  bl:string; invoiceId:string; invoiceCode:string; date:string; qty:number; label:string;
  amount:number; applied:number; used:number; extra:number; cumulative:number; fne?:string;
}
export interface RepackStats {
  deliveries:RepackDelivery[];
  equivalentUnits:number;
  clearedSurplus:number;
  needsReview:boolean;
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

export function repackProof(s:RepackStats) {
  return {qty:s.equivalentUnits,target:s.target,parts:s.deliveries.filter(b=>b.applied>0).map(b=>({bl:b.bl,invoiceId:b.invoiceId,qty:b.used,amount:b.applied}))};
}

/** Le seuil porte sur les livraisons d'un flacon, y compris les BL déjà facturés. */
export function bottleSummary(op:Repackaging,bottle:number){
 const slips=(op.bons??[]).filter(b=>(b.bottle??1)===bottle);
 const ref=op.code+"-F"+bottle;
 const parts:typeof slips=[];
 let total=0,units=0;
 for(const b of slips){
   if(total<op.parentSalePrice)parts.push(b);
   total+=b.qty*b.unitPrice;
   units+=b.qty;
 }
 const reached=op.parentSalePrice>0&&total>=op.parentSalePrice;
 return {ref,slips,parts,total,units,reached,extra:Math.max(0,total-op.parentSalePrice),remaining:Math.max(0,op.units/op.parentQty-units)};
}

export function repackStats(db: DemoDB, op: Repackaging): RepackStats {
  const parent = db.products.find((p) => p.id === op.parentProductId);
  const child = db.products.find((p) => p.id === op.childProductId);
  const lot = db.lots.find((l) => l.id === op.childLotId);
  const deliveries:RepackDelivery[]=[];
  let equivalentUnits=0,cleared=0,needsReview=false;
  // Les mouvements sont ajoutés en tête. En cas d'égalité, conserver l'ordre de saisie.
  const moves = db.movements.filter((m) => m.lotId === op.childLotId && m.qty < 0).reverse().sort((a, b) => a.date.localeCompare(b.date));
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
    const slip=op.bons?.find(b=>b.move===m.id);
    const inv = m.ref?.kind === "facture" ? db.invoices.find((i) => i.id === m.ref!.id) : undefined;
    if(!inv||inv.kind!=="facture"||["annulee","ancien","a_valider","brouillon"].includes(inv.status)){
      if(!slip)otherUnits+=q;
      continue;
    }
    const lines=inv.lines.filter(l=>l.productId===op.childProductId);
    const line=m.ref?.lineId?lines.find(l=>l.id===m.ref?.lineId):lines.length===1?lines[0]:undefined;
    if(!line){needsReview=true;otherUnits+=q;continue}
    if(inv.creditNoteIds?.length)needsReview=true;
    const unit=line.unitPrice*(1-(line.discountPct??0)/100);
    const amount=Math.round(q*unit);
    if(!Number.isFinite(amount)||amount<0){needsReview=true;otherUnits+=q;continue}
    const applied=Math.max(0,Math.min(target-revenue,amount));
    // L'unité qui franchit le seuil compte une fois, seul son excédent va au surplus.
    const used=applied===0?0:applied===amount?q:Math.min(q,Math.ceil((applied-0.5)/unit));
    equivalentUnits+=used;
    soldUnits+=q;
    revenue+=amount;
    if(inv.status==="payee")cleared+=amount;
    deliveries.push({bl:slip?.code??("BL-"+op.code+"-"+m.id),invoiceId:inv.id,invoiceCode:inv.code,date:m.date,
      qty:q,label:line.label,amount,applied,used,extra:amount-applied,cumulative:revenue,fne:inv.fneNumber});
    if (!reachedAt && target>0 && revenue >= target) reachedAt = m.date;
  }
  const remaining = lot?.qtyAvailable ?? 0;
  const cost = Math.round(op.parentQty * op.parentUnitCost);
  const salePrice = child?.salePrice ?? op.childSalePrice;
  const potentialRevenue = revenue + remaining * salePrice;
  return {
    deliveries,equivalentUnits,needsReview,clearedSurplus:Math.max(0,cleared-target),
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
