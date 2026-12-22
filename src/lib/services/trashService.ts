import {guardRemoval} from "../removal";
/**
 * Suppressions tracées et ajustement du stock.
 *
 * - Supprimer un article : s'il n'a jamais servi (aucun lot, vente, ordonnance, commande…), il est retiré de la base
 *   et une copie est gardée dans la corbeille ; sinon il est masqué partout (l'historique garde son nom)
 *   et son stock restant est sorti par un mouvement tracé.
 * - Supprimer une consultation : refusé si elle est facturée ou si une ordonnance a été délivrée ;
 *   sinon elle est retirée avec ses ordonnances non délivrées, et gardée dans la corbeille.
 * - Rétablir : le DG peut rétablir un élément de la corbeille.
 * - Ajuster le stock : la quantité comptée remplace la quantité affichée, avec un motif ; appliqué tout de suite
 *   par qui a le droit de valider le stock, sinon proposé au DG.
 * Chaque suppression garde qui l'a faite, sa fonction, quand, pourquoi, et qui avait enregistré l'élément.
 */
import { syncVaccines } from "./vaccinationService";
import { can, roleLabel, type ModuleId } from "../permissions";
import { uid } from "../format";
import type { ActionCtx, Consultation, DemoDB, Prescription, Product, StockCorrection, TrashItem } from "../types";
import { audit, fail, must, produce, type Service } from "./core";
import { applyMovement } from "./inventoryService";
import { NO_EXPIRY } from "./stockEntryService";

function requirePerm(ctx: ActionCtx, module: ModuleId, what: string) {
  if (!can(ctx.user.roleId, module, "delete")) fail(`Vous n'avez pas le droit de supprimer ${what}. Le DG peut l'accorder dans Administration → Rôles et droits (colonne « Suppression »).`);
}
function cleanReason(r: string) {
  const reason = (r ?? "").trim();
  if (reason.length < 3) fail("Indiquez le motif de la suppression (ex. « créé en double », « erreur de saisie »).");
  return reason;
}
function createdOf(d: DemoDB, code: string): { by?: string; at?: string } {
  const a = [...d.audit].reverse().find((x) => /cr[ée]ation/i.test(x.action) && x.target.startsWith(code));
  return { by: a?.userId, at: a?.date };
}

/** Ce qui utilise encore un article (empêche de l'effacer pour de bon). */
export function productUsage(d: DemoDB, id: string): string[] {
  const u: string[] = [];
  const n = (label: string, k: number) => k && u.push(`${k} ${label}`);
  n("lot(s)", d.lots.filter((l) => l.productId === id).length);
  n("mouvement(s) de stock", d.movements.filter((m) => m.productId === id).length);
  n("ligne(s) de facture", d.invoices.reduce((t, i) => t + i.lines.filter((l) => l.productId === id).length, 0));
  n("prescription(s)", d.prescriptions.filter((p) => p.productId === id).length);
  n("commande(s) fournisseur", d.purchaseOrders.filter((p) => p.lines.some((l) => l.productId === id)).length);
  n("traitement(s)", (d.treatments ?? []).filter((t) => t.productId === id).length);
  n("article(s) reconditionné(s)", d.products.filter((p) => p.repack?.parentId === id).length);
  return u;
}

export const deleteProduct: Service<{ id: string; reason: string }, "efface" | "masque"> = (db, ctx, input) =>
  produce(db, (d) => {
    guardRemoval(d,ctx,"produit");
    requirePerm(ctx, "stock", "un article du catalogue");
    const reason = cleanReason(input.reason);
    const p = must(d.products.find((x) => x.id === input.id), "Article introuvable.");
    if (p.deleted) fail("Cet article est déjà supprimé.");
    const created = { by: p.createdById ?? createdOf(d, p.code).by, at: p.createdAt ?? createdOf(d, p.code).at };
    const usage = productUsage(d, p.id);
    d.trash ??= [];
    const item: TrashItem = { id: uid("trs"), kind: "produit", refId: p.id, label: `${p.code} — ${p.name}`, deletedAt: ctx.now, deletedById: ctx.user.id, deletedByRole: roleLabel(ctx.user.roleId), reason, createdById: created.by, createdAt: created.at };
    if (!usage.length) {
      item.snapshot = JSON.stringify(p);
      d.products = d.products.filter((x) => x.id !== p.id);
      d.trash.unshift(item);
      audit(d, ctx, { module: "Stock", action: "Suppression d'article", target: `${p.code} — ${p.name}`, reason });
      return { data: "efface", message: `${p.name} supprimé du catalogue. Il reste dans la corbeille.` };
    }
    // Article déjà utilisé : masqué partout, stock restant sorti avec le motif.
    let out = 0;
    d.lots
      .filter((l) => l.productId === p.id && l.qtyAvailable > 0)
      .forEach((l, i) => {
        out += l.qtyAvailable;
        applyMovement(d, ctx, { lotId: l.id, type: "correction", qty: -l.qtyAvailable, note: `Suppression de l'article — ${reason}`, opKey: `del-${p.id}-${l.id}-${i}` });
      });
    p.deleted = { at: ctx.now, byId: ctx.user.id, reason };
    p.status = "inactif";
    item.effects = `Masqué : déjà utilisé (${usage.join(", ")}).${out ? ` ${out} ${p.stockUnit.toLowerCase()}(s) retiré(s) du stock.` : ""}`;
    d.trash.unshift(item);
    audit(d, ctx, { module: "Stock", action: "Suppression d'article", target: `${p.code} — ${p.name}`, reason, newValue: item.effects });
    return { data: "masque", message: `${p.name} retiré du catalogue. Déjà utilisé, il reste lisible dans l'historique${out ? ` ; ${out} unité(s) sorties du stock` : ""}.` };
  });

export const deleteConsultation: Service<{ id: string; reason: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    guardRemoval(d,ctx,"consultation");
    requirePerm(ctx, "consultations", "une consultation");
    const reason = cleanReason(input.reason);
    const c = must(d.consultations.find((x) => x.id === input.id), "Consultation introuvable.");
    const inv = d.invoices.find((i) => i.status !== "annulee" && (i.id === c.invoiceId || i.lines.some((l) => l.source?.kind === "consultation" && l.source.id === c.id)));
    if (inv) fail(`Cette consultation est facturée (${inv.code}). Annulez d'abord la facture ou faites un avoir, puis supprimez la consultation.`);
    const rx = d.prescriptions.filter((p) => p.consultationId === c.id);
    const delivered = rx.filter((p) => p.status === "delivree" || p.status === "partiellement_delivree");
    if (delivered.length) fail(`Une ordonnance de cette consultation a déjà été délivrée (${delivered[0]!.code}) : la consultation ne peut pas être supprimée.`);
    // Vaccins faits : doses remises en stock et lignes du carnet retirées.
    if (c.vaccines?.length) {
      const before = c.vaccines.map((x) => ({ ...x }));
      c.vaccines = [];
      syncVaccines(d, ctx, c, before);
    }
    d.consultations = d.consultations.filter((x) => x.id !== c.id);
    d.prescriptions = d.prescriptions.filter((p) => p.consultationId !== c.id);
    for (const a of d.appointments) if (a.consultationId === c.id) a.consultationId = undefined;
    for (const n of d.nutritionPlans ?? []) if (n.consultationId === c.id) n.consultationId = undefined;
    for (const t of d.treatments ?? []) if (t.consultationId === c.id) t.consultationId = undefined;
    for (const p of d.patients) for (const e of p.exams ?? []) if (e.consultationId === c.id) e.consultationId = undefined;
    d.trash ??= [];
    const pt = d.patients.find((x) => x.id === c.patientId);
    d.trash.unshift({
      id: uid("trs"),
      kind: "consultation",
      refId: c.id,
      label: `${c.code} — ${pt?.name ?? "?"} (${c.date.slice(0, 10).split("-").reverse().join("/")})`,
      deletedAt: ctx.now,
      deletedById: ctx.user.id,
      deletedByRole: roleLabel(ctx.user.roleId),
      reason,
      createdById: c.authorId,
      createdAt: c.date,
      snapshot: JSON.stringify({ consultation: c, prescriptions: rx }),
      effects: rx.length ? `${rx.length} ordonnance(s) non délivrée(s) retirée(s) avec elle.` : undefined,
    });
    audit(d, ctx, { module: "Consultations", action: "Suppression de consultation", target: `${c.code} — ${pt?.name ?? ""}`, reason });
    return { message: `Consultation ${c.code} supprimée. Elle reste dans la corbeille.` };
  });

export const restoreTrashItem: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG peut rétablir un élément supprimé.");
    const t = must((d.trash ?? []).find((x) => x.id === id), "Élément introuvable.");
    if (t.restoredAt) fail("Cet élément a déjà été rétabli.");
    if (t.kind === "produit") {
      const existing = d.products.find((p) => p.id === t.refId);
      if (existing) {
        existing.deleted = undefined;
        existing.status = "actif";
      } else {
        const p = JSON.parse(must(t.snapshot, "Copie introuvable.")) as Product;
        if (d.products.some((x) => x.code === p.code)) fail(`Un autre article porte déjà le code ${p.code}.`);
        d.products.unshift(p);
      }
    } else {
      const s = JSON.parse(must(t.snapshot, "Copie introuvable.")) as { consultation: Consultation; prescriptions: Prescription[] };
      if (d.consultations.some((x) => x.id === s.consultation.id)) fail("Cette consultation existe déjà.");
      if (!d.patients.some((p) => p.id === s.consultation.patientId)) fail("L'animal de cette consultation n'existe plus.");
      d.consultations.unshift(s.consultation);
      d.prescriptions.unshift(...s.prescriptions.filter((p) => !d.prescriptions.some((x) => x.id === p.id)));
    }
    t.restoredAt = ctx.now;
    t.restoredById = ctx.user.id;
    audit(d, ctx, { module: t.kind === "produit" ? "Stock" : "Consultations", action: "Rétablissement après suppression", target: t.label });
    return { message: `${t.label} rétabli${t.kind === "produit" && !t.snapshot ? " (le stock retiré n'est pas remis : faites une entrée si besoin)" : ""}.` };
  });

export const ADJUST_REASONS = ["Inventaire : quantité comptée", "Casse ou perte", "Produit périmé jeté", "Erreur de saisie", "Autre"] as const;

/**
 * Ajuster le stock d'un article dans l'établissement : la quantité comptée remplace l'affichée.
 * Baisse : sortie sur les lots qui périment en premier. Hausse : ajout au lot le plus récent (ou un lot « AJUSTEMENT »).
 */
export const adjustProductStock: Service<{ productId: string; counted: number; reason: string; note?: string }, { delta: number; applied: boolean }> = (db, ctx, input) =>
  produce(db, (d) => {
    const p = must(d.products.find((x) => x.id === input.productId), "Article introuvable.");
    if (!Number.isInteger(input.counted) || input.counted < 0) fail("Quantité comptée : un nombre entier, zéro ou plus.");
    const motive = `${input.reason}${input.note?.trim() ? ` — ${input.note.trim()}` : ""}`;
    if (!input.reason.trim() || (input.reason === "Autre" && !input.note?.trim())) fail("Indiquez le motif de l'ajustement.");
    const lots = d.lots.filter((l) => l.productId === p.id && l.establishmentId === ctx.establishmentId && l.status !== "perime").sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    const current = lots.reduce((t, l) => t + l.qtyAvailable, 0);
    const delta = input.counted - current;
    if (!delta) fail(`Le stock affiché est déjà de ${current} : rien à ajuster.`);
    const direct = can(ctx.user.roleId, "stock", "validate");
    const changes: { lotId: string; qty: number }[] = [];
    if (delta < 0) {
      let left = -delta;
      for (const l of lots) {
        if (!left) break;
        const q = Math.min(left, l.qtyAvailable);
        if (q > 0) changes.push({ lotId: l.id, qty: -q });
        left -= q;
      }
    } else {
      let lot = [...lots].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
      if (!lot) {
        const est = d.establishments.find((e) => e.id === ctx.establishmentId);
        lot = { id: uid("lot"), ref: `AJUSTEMENT-${ctx.now.slice(0, 10).replace(/-/g, "")}`, productId: p.id, supplierId: p.supplierId, establishmentId: ctx.establishmentId, location: est?.locations[0] ?? "Pharmacie", receivedAt: ctx.now.slice(0, 10), expiryDate: NO_EXPIRY, qtyReceived: 0, qtyAvailable: 0, unitCost: p.purchasePrice, status: "disponible" };
        d.lots.push(lot);
      }
      changes.push({ lotId: lot.id, qty: delta });
    }
    const kind: StockCorrection["kind"] = /inventaire/i.test(input.reason) ? "inventaire" : /casse|perte|périmé/i.test(input.reason) && delta < 0 ? "perte" : "correction";
    const op = uid("adj");
    changes.forEach((c, i) => {
      if (direct) applyMovement(d, ctx, { lotId: c.lotId, type: kind === "inventaire" ? "inventaire" : kind === "perte" ? "perte" : "correction", qty: c.qty, note: `Ajustement : ${motive}`, opKey: `${op}-${i}` });
      else d.corrections.unshift({ id: uid("cor"), date: ctx.now, lotId: c.lotId, productId: p.id, qtyDelta: c.qty, reason: `Ajustement : ${motive}`, kind, requestedById: ctx.user.id, status: "proposee" });
    });
    audit(d, ctx, { module: "Stock", action: direct ? "Ajustement du stock" : "Ajustement du stock proposé", target: `${p.code} — ${p.name}`, oldValue: String(current), newValue: String(input.counted), reason: motive });
    return {
      data: { delta, applied: direct },
      message: direct ? `Stock de ${p.name} : ${current} → ${input.counted}. Le mouvement est tracé avec son motif.` : `Ajustement ${current} → ${input.counted} proposé : il sera appliqué après validation du DG.`,
    };
  });
