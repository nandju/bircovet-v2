/**
 * Prélèvements d'usage clinique : chaque injection est tirée d'un flacon entamé ;
 * un nouveau flacon est entamé (et sort du stock) quand le précédent est vide ou dépassé après ouverture.
 */
import { pickLotsFEFO, productName } from "../calc";
import { DEFAULT_CLINIC_USE, fmtQty, openContainersOf } from "../clinicUse";
import { addDays, uid } from "../format";
import type { ActionCtx, AdministeredItem, Consultation, DemoDB, EntityRef } from "../types";
import { audit, fail, must, notify, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";

const EPS = 1e-9;
/** Motif posé automatiquement quand un flacon est vidé par les injections (il peut être rouvert si une injection est annulée). */
const AUTO_EMPTY = "Vidé par les injections";

/** Ferme les flacons dont la durée après ouverture est dépassée (le reste est compté comme perte). */
function expireOpened(d: DemoDB, ctx: ActionCtx, productId: string) {
  for (const c of openContainersOf(d, productId, ctx.establishmentId))
    if (c.useBy && c.useBy < today(ctx)) {
      c.closedAt = ctx.now;
      c.wasted = c.remaining;
      c.closeReason = "Durée d'utilisation après ouverture dépassée";
      c.remaining = 0;
    }
}

/** Tire `qty` (unité d'utilisation) des flacons entamés, en entamant de nouveaux flacons si besoin. */
export function drawClinical(d: DemoDB, ctx: ActionCtx, productId: string, qty: number, ref: EntityRef, opKey: string): NonNullable<AdministeredItem["draws"]> {
  const p = must(d.products.find((x) => x.id === productId), "Produit introuvable.");
  const cu = p.clinicUse ?? DEFAULT_CLINIC_USE;
  if (!(qty > 0)) fail(`${p.name} : quantité administrée invalide.`);
  expireOpened(d, ctx, productId);
  const draws: NonNullable<AdministeredItem["draws"]> = [];
  let need = qty;
  let k = 0;
  while (need > EPS) {
    let c = openContainersOf(d, productId, ctx.establishmentId).find((x) => x.remaining > EPS);
    if (!c) {
      const pick = pickLotsFEFO(d, productId, ctx.establishmentId, 1, today(ctx));
      if (!pick.ok) fail(`${p.name} : plus aucun ${p.stockUnit.toLowerCase()} en stock pour ${fmtQty(need)} ${cu.unit}. Faites entrer du stock (Pharmacie → Reprise du stock) ou retirez ce soin.`);
      const lotId = (pick as { allocations: { lotId: string }[] }).allocations[0].lotId;
      const lot = must(d.lots.find((l) => l.id === lotId));
      applyMovement(d, ctx, { lotId, type: "administration", qty: -1, ref, note: `${p.stockUnit} entamé pour l'usage en clinique (${cu.perStockUnit} ${cu.unit})`, opKey: `${opKey}-open-${k++}` });
      c = { id: uid("ctn"), productId, lotId, lotRef: lot.ref, establishmentId: ctx.establishmentId, openedAt: ctx.now, openedById: ctx.user.id, capacity: cu.perStockUnit, remaining: cu.perStockUnit, useBy: cu.inUseDays ? addDays(today(ctx), cu.inUseDays) : undefined };
      if (!c.useBy) delete c.useBy;
      (d.openContainers = d.openContainers ?? []).push(c);
      const left = d.lots.filter((l) => l.productId === productId && l.establishmentId === ctx.establishmentId && l.status === "disponible" && l.expiryDate >= today(ctx)).reduce((s, l) => s + l.qtyAvailable, 0);
      if (left === 0) notify(d, ctx, { title: `Dernier ${p.stockUnit.toLowerCase()} entamé : ${p.name}`, body: `Plus aucun ${p.stockUnit.toLowerCase()} plein en stock. Il reste ${fmtQty(cu.perStockUnit)} ${cu.unit} dans le ${p.stockUnit.toLowerCase()} en cours.`, level: "alerte", link: "/stock/usage-clinique", toRoles: ["dg", "accueil"] });
    }
    const take = Math.min(c.remaining, need);
    c.remaining = Math.round((c.remaining - take) * 1000) / 1000;
    need = Math.round((need - take) * 1000) / 1000;
    draws.push({ containerId: c.id, qty: take, lotRef: c.lotRef });
    if (c.remaining <= EPS) {
      c.remaining = 0;
      c.closedAt = ctx.now;
      c.wasted = 0;
      c.closeReason = AUTO_EMPTY;
    }
  }
  return draws;
}

/** Remet dans leurs flacons (s'ils sont encore ouverts) des quantités prélevées par erreur. */
export function restoreDraws(d: DemoDB, draws: AdministeredItem["draws"]) {
  for (const x of draws ?? []) {
    const c = (d.openContainers ?? []).find((y) => y.id === x.containerId);
    if (!c) continue;
    if (c.closedAt && c.closeReason === AUTO_EMPTY) {
      delete c.closedAt;
      delete c.closeReason;
      delete c.wasted;
    }
    if (!c.closedAt) c.remaining = Math.min(c.capacity, Math.round((c.remaining + x.qty) * 1000) / 1000);
  }
}

/**
 * Accorde les soins administrés d'une consultation avec les flacons :
 * nouveaux soins prélevés, soins retirés ou modifiés remis dans leurs flacons puis prélevés à nouveau.
 * Chaque soin a sa ligne d'acte (même identifiant) pour la facture.
 */
export function syncAdministered(d: DemoDB, ctx: ActionCtx, c: Consultation, before: AdministeredItem[]) {
  const now = c.administered ?? [];
  for (const old of before) {
    const cur = now.find((x) => x.id === old.id);
    if (!cur || cur.qty !== old.qty || cur.productId !== old.productId) restoreDraws(d, old.draws);
    else cur.draws = old.draws;
  }
  for (const it of now) {
    if (it.draws?.length && before.some((o) => o.id === it.id && o.qty === it.qty && o.productId === it.productId)) continue;
    it.draws = drawClinical(d, ctx, it.productId, it.qty, { kind: "consultation", id: c.id }, `adm-${c.id}-${it.id}-${it.qty}-${uid("k")}`);
    if (!c.acts.some((a) => a.id === it.id)) c.acts.push({ id: it.id, label: `Injection — ${productName(d, it.productId)}`, qty: 1, unitPrice: it.price });
  }
  // Une ligne d'acte liée à un soin retiré disparaît avec lui.
  const removed = before.filter((o) => !now.some((x) => x.id === o.id)).map((o) => o.id);
  if (removed.length) c.acts = c.acts.filter((a) => !removed.includes(a.id));
}

/** Ferme un flacon entamé : vide, jeté ou périmé après ouverture. */
export const closeContainer: Service<{ id: string; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "assistant", "accueil"], "fermeture d'un flacon");
    const c = must((d.openContainers ?? []).find((x) => x.id === input.id), "Flacon introuvable.");
    if (c.closedAt) fail("Flacon déjà fermé.");
    if (c.remaining > EPS && !input.reason.trim()) fail("Indiquez pourquoi le reste est jeté.");
    c.closedAt = ctx.now;
    c.wasted = c.remaining;
    c.closeReason = input.reason.trim() || "Flacon vide";
    c.remaining = 0;
    audit(d, ctx, { module: "Stock", action: "Flacon entamé fermé", target: `${productName(d, c.productId)} — lot ${c.lotRef}`, newValue: c.wasted ? `${fmtQty(c.wasted)} jeté(s)` : "vide", reason: c.closeReason });
    return { message: c.wasted ? `Flacon fermé : ${fmtQty(c.wasted)} perdu(s).` : "Flacon fermé." };
  });
