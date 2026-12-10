import { NO_EXPIRY } from "./stockEntryService";
import { billFromReception } from "./payablesService";
import { approvedFor, poBudgetCheck } from "../budgets";
import { uid } from "../format";
import type { DemoDB, PurchaseOrder, PurchaseOrderLine, ReceptionLine, Supplier } from "../types";
import { audit, fail, must, nextCode, notify, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";
import { baseRole } from "../permissions";

export type SupplierInput = Omit<Supplier, "id" | "code">;

export const createSupplier: Service<SupplierInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    if (!input.name.trim()) fail("Raison sociale requise.");
    const id = uid("sup");
    const code = nextCode(d, "supplier", "FRN", 3);
    d.suppliers.unshift({ ...input, id, code });
    audit(d, ctx, { module: "Achats", action: "Création fournisseur", target: `${code} — ${input.name}` });
    return { message: `Fournisseur ${code} créé.`, data: id };
  });

export const updateSupplier: Service<{ id: string; patch: Partial<SupplierInput> }> = (db, ctx, { id, patch }) =>
  produce(db, (d) => {
    Object.assign(must(d.suppliers.find((s) => s.id === id)), patch);
    return { message: "Fournisseur mis à jour." };
  });

function checkPOLines(lines: PurchaseOrderLine[]) {
  if (!lines.length) fail("Au moins une ligne est requise.");
  if (lines.some((l) => (!l.productId && !l.label?.trim()) || !(l.qtyOrdered > 0) || l.unitPrice < 0)) fail("Ligne de commande invalide : un produit (ou une molécule à coter) et une quantité.");
}

export const poAmount = (po: Pick<PurchaseOrder, "lines">) => po.lines.filter((l) => l.quote?.status !== "indisponible").reduce((s, l) => s + l.qtyOrdered * l.unitPrice, 0);

export const createPurchaseOrder: Service<{ supplierId: string; expectedDate: string; lines: PurchaseOrderLine[]; notes: string; budgetLineId?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil", "assistant"], "commande d'achat");
    must(d.suppliers.find((s) => s.id === input.supplierId && s.status === "actif"), "Fournisseur actif requis.");
    checkPOLines(input.lines);
    const id = uid("po");
    const code = nextCode(d, "po", "BC");
    d.purchaseOrders.unshift({ id, code, supplierId: input.supplierId, establishmentId: ctx.establishmentId, date: today(ctx), expectedDate: input.expectedDate, lines: input.lines.map((l) => ({ ...l, id: l.id || uid("pol") })), status: "brouillon", authorId: ctx.user.id, notes: input.notes, budgetLineId: input.budgetLineId || undefined });
    audit(d, ctx, { module: "Achats", action: "Création de commande", target: code });
    return { message: `Commande ${code} créée en brouillon${baseRole(ctx.user.roleId) === "assistant" ? " — à valider par un responsable" : ""}.`, data: id };
  });

/** Commentaire mensuel de revue des commandes (aide aux prévisions). */
export const saveOrderReview: Service<{ month: string; comment: string }> = (db, ctx, { month, comment }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil", "assistant"], "revue des commandes");
    const r = d.orderReviews.find((x) => x.month === month);
    if (r) {
      r.comment = comment;
      r.userId = ctx.user.id;
      r.date = ctx.now;
    } else {
      d.orderReviews.push({ id: uid("orv"), month, comment, userId: ctx.user.id, date: ctx.now });
    }
    return { message: "Commentaire de revue mensuelle enregistré." };
  });

export const updatePurchaseOrder: Service<{ id: string; expectedDate: string; lines: PurchaseOrderLine[]; notes: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const po = must(d.purchaseOrders.find((x) => x.id === input.id));
    if (po.status !== "brouillon") fail("Seule une commande brouillon est modifiable.");
    checkPOLines(input.lines);
    Object.assign(po, { expectedDate: input.expectedDate, lines: input.lines, notes: input.notes });
    return { message: "Commande enregistrée." };
  });

export const setPOStatus: Service<{ id: string; status: Extract<PurchaseOrder["status"], "envoyee" | "annulee" | "cloturee">; reason?: string }> = (db, ctx, { id, status, reason }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil"], "gestion des commandes");
    const po = must(d.purchaseOrders.find((x) => x.id === id));
    if (status === "envoyee" && po.status !== "brouillon") fail("Seul un brouillon peut être envoyé.");
    if (status === "envoyee" && ctx.user.roleId !== "dg") {
      // La commande validée par le DG part ; sinon elle doit tenir dans un budget validé ou avoir son aval.
      const chk = poBudgetCheck(d, po);
      if (!po.approval && !chk.ok && !approvedFor(d, po.id)) fail(`${chk.reason} Demandez l'aval du DG (ou présentez-lui la commande) avant de l'envoyer.`);
    }
    if (status === "annulee" && !["brouillon", "envoyee"].includes(po.status)) fail("Commande déjà réceptionnée : annulation impossible, clôturez-la.");
    if (status === "cloturee" && !["partiellement_recue", "recue"].includes(po.status)) fail("Seule une commande réceptionnée peut être clôturée.");
    if (status !== "envoyee" && !reason?.trim()) fail("Motif requis.");
    po.status = status;
    audit(d, ctx, { module: "Achats", action: `Commande ${status}`, target: po.code, reason });
    return { message: status === "envoyee" ? "Commande marquée envoyée (simulation — aucun envoi réel au fournisseur)." : "Statut de la commande mis à jour." };
  });

export function receivedForLine(db: DemoDB, poLineId: string): number {
  return db.receptions.filter((r) => r.status === "validee").flatMap((r) => r.lines).filter((l) => l.poLineId === poLineId && l.check?.status !== "refuse").reduce((s, l) => s + l.qtyReceived, 0);
}

/** Réception proposée : ne rend PAS le stock disponible avant validation. */
export const createReception: Service<{ poId?: string; supplierId: string; deliveryNoteRef: string; lines: ReceptionLine[]; source: "manuel" | "bli_edi" }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil", "assistant"], "réception");
    if (!input.lines.length) fail("Aucune ligne à réceptionner.");
    if (input.lines.every((l) => l.qtyReceived <= 0)) fail("Aucune quantité reçue saisie.");
    for (const l of input.lines) {
      if (l.qtyReceived < 0) fail("Quantité reçue invalide.");
      if (l.qtyReceived > 0 && l.expiryDate && l.expiryDate <= today(ctx)) fail(`Le lot ${l.lotRef || "sans numéro"} est déjà périmé.`);
    }
    if (input.poId) {
      const po = must(d.purchaseOrders.find((p) => p.id === input.poId));
      if (!["envoyee", "partiellement_recue"].includes(po.status)) fail("La commande doit être envoyée pour être réceptionnée.");
    }
    const id = uid("rec");
    const code = nextCode(d, "reception", "REC");
    d.receptions.unshift({ id, code, poId: input.poId, supplierId: input.supplierId, establishmentId: ctx.establishmentId, date: today(ctx), source: input.source, deliveryNoteRef: input.deliveryNoteRef, status: "proposee", lines: input.lines.map((l) => ({ ...l, id: l.id || uid("rl") })), authorId: ctx.user.id });
    const gaps = input.lines.filter((l) => l.qtyReceived !== l.qtyOrdered).length;
    notify(d, ctx, { title: "Réception à valider", body: `${code}${gaps ? ` — ${gaps} écart(s) de quantité` : ""}`, level: gaps ? "alerte" : "info", link: "/achats/receptions" });
    audit(d, ctx, { module: "Achats", action: input.source === "bli_edi" ? "Import BLI/EDI simulé → réception proposée" : "Réception proposée", target: code, newValue: `${gaps} écart(s)` });
    return { message: `Réception ${code} proposée. Le stock vendable n'augmentera qu'après validation.`, data: id };
  });

/** Contrôle d'une ligne reçue : conforme, écart (quantité corrigée) ou refusée (casse, péremption courte…). */
export const checkReceptionLine: Service<{ id: string; lineId: string; status: "conforme" | "ecart" | "refuse"; qtyReceived?: number; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const rec = must(d.receptions.find((r) => r.id === input.id));
    if (rec.status !== "proposee") fail("Réception déjà traitée.");
    const l = must(rec.lines.find((x) => x.id === input.lineId));
    if (input.status !== "conforme" && !input.note?.trim()) fail("Précisez l'écart ou le motif du refus.");
    if (input.status === "ecart") {
      if (input.qtyReceived == null || input.qtyReceived < 0) fail("Quantité réellement reçue requise.");
      l.qtyReceived = input.qtyReceived;
    }
    l.check = { status: input.status, note: input.note?.trim() || undefined, byId: ctx.user.id, at: ctx.now };
    return { message: input.status === "conforme" ? "Ligne conforme." : input.status === "ecart" ? "Écart enregistré." : "Ligne refusée : elle n'entrera pas en stock." };
  });

export const validateReception: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil"], "validation de réception");
    const rec = must(d.receptions.find((r) => r.id === id));
    if (rec.status !== "proposee") fail("Réception déjà traitée.");
    const unchecked = rec.lines.filter((l) => !l.check).length;
    if (unchecked) fail(`Contrôlez chaque produit reçu avant validation (${unchecked} ligne(s) restante(s)).`);
    let total = 0;
    for (const l of rec.lines) {
      if (l.qtyReceived <= 0 || l.check?.status === "refuse") continue;
      const prod = must(d.products.find((p) => p.id === l.productId));
      const est = d.establishments.find((e) => e.id === rec.establishmentId);
      const lotId = uid("lot");
      d.lots.push({ id: lotId, ref: l.lotRef.trim() || `SANS-LOT-${today(ctx).replace(/-/g, "")}`, productId: l.productId, supplierId: rec.supplierId, establishmentId: rec.establishmentId, location: est?.locations[0] ?? "Réserve", receivedAt: today(ctx), expiryDate: l.expiryDate || NO_EXPIRY, qtyReceived: 0, qtyAvailable: 0, unitCost: l.unitCost, status: "disponible", receptionId: rec.id });
      applyMovement(d, ctx, { lotId, type: "reception", qty: l.qtyReceived, ref: { kind: "reception", id: rec.id }, note: `${rec.code} — ${prod.name}`, opKey: `rec-${rec.id}-${l.id}` });
      d.lots.find((x) => x.id === lotId)!.qtyReceived = l.qtyReceived;
      total += l.qtyReceived;
    }
    rec.status = "validee";
    rec.validatedById = ctx.user.id;
    rec.validatedAt = ctx.now;
    // La marchandise reçue devient une dette envers le fournisseur.
    billFromReception(d, ctx, rec);
    if (rec.poId) {
      const po = must(d.purchaseOrders.find((p) => p.id === rec.poId));
      const complete = po.lines.every((pl) => receivedForLine(d, pl.id) >= pl.qtyOrdered);
      po.status = complete ? "recue" : "partiellement_recue";
    }
    audit(d, ctx, { module: "Achats", action: "Validation de réception", target: rec.code, newValue: `${total} unité(s) entrée(s) en stock`, decision: `Validée par ${ctx.user.name}` });
    return { message: `Réception validée : ${total} unité(s) effectivement reçue(s) entrée(s) en stock.` };
  });

export const rejectReception: Service<{ id: string; reason: string }> = (db, ctx, { id, reason }) =>
  produce(db, (d) => {
    const rec = must(d.receptions.find((r) => r.id === id));
    if (rec.status !== "proposee") fail("Réception déjà traitée.");
    if (!reason.trim()) fail("Motif requis.");
    rec.status = "rejetee";
    audit(d, ctx, { module: "Achats", action: "Rejet de réception", target: rec.code, reason });
    return { message: "Réception rejetée — aucun mouvement de stock." };
  });

/**
 * Parse un fichier BLI/EDI d'exemple (format CSV simplifié) :
 * CODE_ARTICLE;QTE;LOT;PEREMPTION(AAAA-MM-JJ);PRIX_UNITAIRE
 */
export function parseBLI(db: DemoDB, text: string): { lines: ReceptionLine[]; errors: string[] } {
  const lines: ReceptionLine[] = [];
  const errors: string[] = [];
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !/^code/i.test(l))
    .forEach((row, i) => {
      const [code, qty, lot, exp, price] = row.split(/[;,]/).map((x) => x?.trim());
      const prod = db.products.find((p) => p.code.toLowerCase() === (code ?? "").toLowerCase());
      if (!prod) return errors.push(`Ligne ${i + 1} : article « ${code} » inconnu.`);
      const q = Number(qty);
      if (!(q > 0)) return errors.push(`Ligne ${i + 1} : quantité invalide.`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(exp ?? "")) return errors.push(`Ligne ${i + 1} : date de péremption invalide.`);
      lines.push({ id: uid("rl"), productId: prod.id, qtyOrdered: q, qtyReceived: q, lotRef: lot || `BLI-${i + 1}`, expiryDate: exp!, unitCost: Number(price) || prod.purchasePrice });
    });
  return { lines, errors };
}

/** Présenter la commande (le devis calculé) au DG pour validation. */
export const submitPOToDG: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    const po = must(d.purchaseOrders.find((x) => x.id === id));
    if (po.status !== "brouillon") fail("Seule une commande en brouillon se présente au DG.");
    po.submittedAt = ctx.now;
    const sup = d.suppliers.find((s) => s.id === po.supplierId);
    notify(d, ctx, { title: `Commande à valider : ${po.code}`, body: `${sup?.name ?? "Fournisseur"} · ${po.lines.length} ligne(s) · ${poAmount(po).toLocaleString("fr-FR")} FCFA estimés.`, level: "alerte", toRoles: ["dg"], link: `/achats/commandes/${po.id}`, push: true, rule: "budget" });
    audit(d, ctx, { module: "Achats", action: "Commande présentée au DG", target: po.code });
    return { message: "Commande présentée au DG." };
  });

/** Le DG valide (ou refuse) la commande ; le montant validé sert de référence quand le devis du fournisseur arrive. */
export const decidePO: Service<{ id: string; approve: boolean; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    if (ctx.user.roleId !== "dg") fail("Seul le DG valide une commande.");
    const po = must(d.purchaseOrders.find((x) => x.id === input.id));
    if (po.status !== "brouillon") fail("Commande déjà envoyée ou close.");
    if (!input.approve && !input.note?.trim()) fail("Motif du refus requis.");
    if (input.approve) po.approval = { byId: ctx.user.id, at: ctx.now, amount: poAmount(po), note: input.note?.trim() || undefined };
    else po.approval = undefined;
    po.submittedAt = undefined;
    notify(d, ctx, { title: `Commande ${po.code} ${input.approve ? "validée" : "refusée"}`, body: input.note?.trim() || (input.approve ? "Vous pouvez l'imprimer et l'envoyer au fournisseur." : ""), level: input.approve ? "info" : "alerte", toUserIds: [po.authorId], link: `/achats/commandes/${po.id}` });
    audit(d, ctx, { module: "Achats", action: input.approve ? "Commande validée" : "Commande refusée", target: po.code, decision: input.note });
    return { message: input.approve ? "Commande validée." : "Commande refusée." };
  });

/**
 * Devis du fournisseur reçu : pour chaque ligne, même prix, nouveau prix ou indisponible.
 * Si le total dépasse ce que le DG a validé, la commande lui revient pour une nouvelle validation.
 */
export const recordSupplierQuote: Service<{ id: string; ref: string; lines: { lineId: string; status: "meme_prix" | "nouveau_prix" | "indisponible"; unitPrice?: number; productId?: string }[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil", "assistant"], "devis fournisseur");
    const po = must(d.purchaseOrders.find((x) => x.id === input.id));
    if (!["brouillon", "envoyee"].includes(po.status)) fail("Commande déjà réceptionnée ou close.");
    for (const q of input.lines) {
      const l = must(po.lines.find((x) => x.id === q.lineId), "Ligne introuvable.");
      const previousPrice = l.unitPrice;
      if (q.status === "nouveau_prix") {
        if (!(q.unitPrice! >= 0)) fail("Nouveau prix requis.");
        l.unitPrice = q.unitPrice!;
      }
      if (q.productId) {
        must(d.products.find((p) => p.id === q.productId), "Produit introuvable.");
        l.productId = q.productId;
      }
      l.quote = { status: q.status, previousPrice, at: ctx.now };
    }
    po.supplierQuote = { ref: input.ref.trim(), at: ctx.now, byId: ctx.user.id };
    const amount = poAmount(po);
    let msg = "Devis du fournisseur enregistré.";
    if (po.approval && amount > po.approval.amount + 0.5) {
      po.approval = undefined;
      notify(d, ctx, { title: `Commande ${po.code} : devis plus cher`, body: `Le fournisseur annonce ${amount.toLocaleString("fr-FR")} FCFA. Nouvelle validation nécessaire.`, level: "alerte", toRoles: ["dg"], link: `/achats/commandes/${po.id}` });
      msg = "Devis enregistré : il dépasse le montant validé, la commande revient au DG.";
    }
    const missing = po.lines.filter((l) => l.quote?.status === "indisponible").length;
    audit(d, ctx, { module: "Achats", action: "Devis fournisseur", target: po.code, newValue: `${amount.toLocaleString("fr-FR")} FCFA${missing ? ` · ${missing} indisponible(s)` : ""}` });
    return { message: missing ? `${msg} ${missing} produit(s) indisponible(s) : vous pouvez les demander à un autre fournisseur.` : msg };
  });

/** Demander les lignes indisponibles (ou des molécules) à un autre fournisseur : nouvelle commande en brouillon. */
export const reorderElsewhere: Service<{ id: string; supplierId: string; lineIds: string[] }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "accueil", "assistant"], "commande d'achat");
    const po = must(d.purchaseOrders.find((x) => x.id === input.id));
    must(d.suppliers.find((s) => s.id === input.supplierId && s.status === "actif"), "Fournisseur actif requis.");
    if (input.supplierId === po.supplierId) fail("Choisissez un autre fournisseur.");
    const lines = po.lines.filter((l) => input.lineIds.includes(l.id));
    if (!lines.length) fail("Aucune ligne choisie.");
    const id = uid("po");
    const code = nextCode(d, "po", "BC");
    d.purchaseOrders.unshift({ id, code, supplierId: input.supplierId, establishmentId: po.establishmentId, date: today(ctx), expectedDate: po.expectedDate, lines: lines.map((l) => ({ id: uid("pol"), productId: l.productId, label: l.label, qtyOrdered: l.qtyOrdered, unitPrice: l.quote?.previousPrice ?? l.unitPrice })), status: "brouillon", authorId: ctx.user.id, notes: `Reprise de ${po.code} (indisponible chez le premier fournisseur).`, fromPoId: po.id, budgetLineId: po.budgetLineId });
    audit(d, ctx, { module: "Achats", action: "Commande chez un autre fournisseur", target: code, newValue: `depuis ${po.code}` });
    return { message: `Commande ${code} créée en brouillon pour l'autre fournisseur.`, data: id };
  });
