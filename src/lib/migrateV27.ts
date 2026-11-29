/**
 * Schéma v27 : reconditionnement. Exemple : un flacon d'ivermectine de 100 ml vendu en 10 × 10 ml,
 * dont un déjà au-delà du prix du flacon entier, et un second en cours de vente.
 * Les opérations passent par les services (mêmes règles que dans l'application).
 */
import { addDays } from "./format";
import { counterSale } from "./services/counterSaleService";
import { createRepackItem, repackLot } from "./services/repackService";
import type { Service } from "./services/core";
import type { ActionCtx, DemoDB } from "./types";

export function migrateToV27(db: DemoDB, now: string, demo = false): DemoDB {
  const done = (d: DemoDB): DemoDB => ({ ...d, schemaVersion: 27, repackagings: d.repackagings ?? [] });
  if (db.repackagings?.length || db.products.some((p) => p.repack)) return done(db);
  // États réels : collection initialisée vide, sans exemple de reconditionnement.
  if (!demo) return done(db);
  const user = db.users.find((u) => u.id === "u-acc") ?? db.users.find((u) => u.roleId === "dg");
  const parent = db.products.find((p) => p.id === "prd-28");
  if (!user || !parent) return done(db);
  const today = now.slice(0, 10);
  const lots = () => cur.lots.filter((l) => l.productId === parent.id && l.establishmentId === "est-abj" && l.status === "disponible" && l.qtyAvailable > 0 && l.expiryDate > addDays(today, 30));
  let cur = db;
  const at = (d: number, h: string): ActionCtx => ({ user, establishmentId: "est-abj", offline: false, now: `${addDays(today, d)}T${h}`, opKey: `migrateV27.${d}.${h}` });
  const step = <I, T>(svc: Service<I, T>, ctx: ActionCtx, input: I): T | undefined => {
    const r = svc(cur, ctx, input);
    if (!r.ok) return undefined;
    cur = r.db;
    return r.data;
  };
  if (lots().reduce((s, l) => s + l.qtyAvailable, 0) < 3) return done(db);
  const childId = step(createRepackItem, at(-13, "09:00"), { parentId: parent.id, perParent: 10, sizeLabel: "10 ml", salePrice: 1800, inUseDays: 28 });
  if (!childId) return done(db);
  const sell = (d: number, qty: number, k: string) => step(counterSale, at(d, "10:30"), { lines: [{ productId: childId, qty, unitPrice: 1800, discountPct: 0 }], payment: { method: "especes", accountId: "acc-caisse-abj", amount: qty * 1800 }, species: "Bovin", purpose: "Déparasitage", opKey: `seed-rcd-${k}` });
  step(repackLot, at(-12, "08:30"), { childProductId: childId, parentLotId: lots()[0].id, parentQty: 1, note: "Demande d'éleveurs pour de petites quantités (démonstration).", opKey: "seed-rcd-1" });
  sell(-11, 3, "a");
  sell(-8, 3, "b");
  sell(-6, 2, "c");
  sell(-4, 1, "d");
  step(repackLot, at(-3, "08:30"), { childProductId: childId, parentLotId: lots()[0].id, parentQty: 1, opKey: "seed-rcd-2" });
  sell(-2, 2, "e");
  sell(-1, 1, "f");
  return done(cur);
}
