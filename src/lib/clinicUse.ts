/**
 * Usage en clinique des produits injectables (et autres produits fractionnés).
 * - Le stock compte des flacons ; la clinique consomme des millilitres.
 * - Un flacon est « entamé » à la première injection : il sort du stock (mouvement « administration »)
 *   et l'on suit ce qu'il reste dedans. Quand il est vide, le suivant est entamé automatiquement (lot le plus proche de péremption).
 * - L'injection se facture au tarif de l'espèce (ou au ml), jamais au prix du flacon.
 */
import { normalize } from "./format";
import type { ClinicUse, DemoDB, OpenContainer, Product } from "./types";

export const DEFAULT_CLINIC_USE: ClinicUse = { unit: "ml", perStockUnit: 100, pricing: "injection", defaultPrice: 3000, speciesPrices: [], defaultQty: 1, alertDays: 14 };

/** Tarif de l'injection pour une espèce (règle de l'espèce, sinon tarif par défaut), multiplié par la quantité si tarif « au ml ». */
export function injectionPrice(cu: ClinicUse, species: string | undefined, qty: number): number {
  const rule = cu.speciesPrices.find((r) => normalize(r.species) === normalize(species ?? ""));
  const base = rule?.price ?? cu.defaultPrice;
  return Math.round(cu.pricing === "unite" ? base * (qty > 0 ? qty : 0) : base);
}

export const openContainersOf = (db: DemoDB, productId: string, establishmentId?: string): OpenContainer[] =>
  (db.openContainers ?? []).filter((c) => c.productId === productId && !c.closedAt && !c.missionId && (!establishmentId || c.establishmentId === establishmentId)).sort((a, b) => a.openedAt.localeCompare(b.openedAt));

export interface ClinicStock {
  p: Product;
  cu: ClinicUse;
  /** Reste dans les flacons entamés. */
  inOpen: number;
  open: OpenContainer[];
  /** Flacons pleins encore en stock (utilisables). */
  fullUnits: number;
  /** Total disponible en unité d'utilisation (ml). */
  available: number;
  /** Consommation moyenne par jour sur 30 jours. */
  perDay: number;
  /** Jours restants au rythme actuel (Infinity si aucune consommation). */
  daysLeft: number;
  usedLast30: number;
  injections30: number;
  status: "rupture" | "critique" | "bas" | "ok";
}

/** État d'un produit d'usage clinique dans un établissement : flacons entamés, pleins, consommation, jours restants. */
export function clinicStock(db: DemoDB, p: Product, establishmentId: string, todayIso: string): ClinicStock {
  const cu = p.clinicUse ?? DEFAULT_CLINIC_USE;
  const open = openContainersOf(db, p.id, establishmentId);
  const inOpen = open.filter(c=>(!c.useBy||c.useBy>=todayIso)&&db.lots.some(l=>l.id===c.lotId&&l.status==="disponible"&&l.expiryDate>=todayIso&&l.establishmentId===establishmentId&&l.productId===p.id)).reduce((s, c) => s + c.remaining, 0);
  const fullUnits = db.lots.filter((l) => l.productId === p.id && l.establishmentId === establishmentId && l.status === "disponible" && l.expiryDate >= todayIso).reduce((s, l) => s + l.qtyAvailable, 0);
  const available = inOpen + fullUnits * cu.perStockUnit;
  const since = new Date(`${todayIso}T00:00:00`);
  since.setDate(since.getDate() - 30);
  const from = since.toISOString().slice(0, 10);
  let used = 0;
  let n = 0;
  for (const c of db.consultations)
    if (c.establishmentId === establishmentId && c.date.slice(0, 10) >= from)
      for (const a of c.administered ?? [])
        if (a.productId === p.id && a.draws?.length) {
          used += a.qty;
          n++;
        }
  for(const inv of db.invoices??[]) {
    if(!inv.herdRoundId||inv.establishmentId!==establishmentId||!inv.validatedAt||inv.validatedAt.slice(0,10)<from)continue;
    for(const u of inv.herdUsage??[]) if(u.productId===p.id&&u.draws?.length) used+=u.qty;
  }
  // Soins d'hospitalisation : comptés en flacons entiers (sortis du stock), convertis en unités d'utilisation.
  for (const h of db.hospitalizations ?? [])
    if (h.establishmentId === establishmentId)
      for (const x of h.careActs ?? []) if (x.productId === p.id && x.qty && x.date.slice(0, 10) >= from) used += x.qty * cu.perStockUnit;
        else if (x.clinic?.productId === p.id && x.date.slice(0, 10) >= from) { used += x.clinic.qty; n++; }
  const perDay = used / 30;
  const daysLeft = perDay > 0 ? available / perDay : Infinity;
  const alert = cu.alertDays ?? 14;
  const status = available <= 0 ? "rupture" : fullUnits === 0 || daysLeft < alert / 2 ? "critique" : daysLeft < alert ? "bas" : "ok";
  return { p, cu, inOpen, open, fullUnits, available, perDay, daysLeft, usedLast30: used, injections30: n, status };
}

export const clinicProducts = (db: DemoDB) => db.products.filter((p) => p.clinicUse && p.status === "actif");

export const fmtQty = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
