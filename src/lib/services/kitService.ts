/**
 * Trousses et caisses : stock confié à une personne (trousse) ou rangé dans une boîte (caisse terrain, chirurgie…).
 *
 * - Doter une trousse sort le produit du stock de la clinique : c'est une sortie clinique, pas une vente.
 * - Le titulaire déclare ce qu'il utilise, et pour qui (animal, client, ferme, mission) : ces déclarations
 *   relient les produits aux interventions.
 * - Un comptage de la trousse fait apparaître ce qui a été utilisé sans être déclaré (« non déclaré »),
 *   sans bloquer personne : c'est une information pour le DG.
 * - Le titulaire demande un réapprovisionnement ; le DG ou l'accueil le sert depuis le stock (premier périmé, premier sorti).
 *   La fréquence des demandes mesure le rythme d'utilisation.
 */
import { lotBlockReason } from "../calc";
import { uid } from "../format";
import type { ActionCtx, DemoDB, Kit, KitLine, KitUseLink } from "../types";
import { audit, fail, must, nextCode, notify, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";
import { baseRole } from "../permissions";

const MANAGERS = ["dg", "accueil"] as const;
const isManager = (ctx: ActionCtx) => (MANAGERS as readonly string[]).includes(baseRole(ctx.user.roleId));
const kitOf = (d: DemoDB, id: string) => must((d.kits ?? []).find((k) => k.id === id), "Trousse introuvable.");
/** Le titulaire, le DG ou l'accueil. */
function requireHolderOrManager(ctx: ActionCtx, k: Kit) {
  if (k.holderId !== ctx.user.id && !isManager(ctx)) fail("Réservé au titulaire de la trousse, au DG ou à l'accueil.");
}
const productName = (d: DemoDB, id: string) => d.products.find((p) => p.id === id)?.name ?? "Produit";
const intQty = (q: number, label = "Quantité") => {
  if (!Number.isFinite(q) || q <= 0) fail(`${label} invalide.`);
};

export type KitInput = { id?: string; name: string; kind: Kit["kind"]; holderId?: string; standard: { productId: string; qty: number }[]; note?: string; status?: Kit["status"] };

export const saveKit: Service<KitInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "trousses");
    const name = input.name.trim();
    if (!name) fail("Nom de la trousse requis.");
    if (input.kind === "trousse" && !input.holderId) fail("Une trousse est confiée à une personne : choisissez le titulaire.");
    if (input.holderId) must(d.users.find((u) => u.id === input.holderId && u.active), "Titulaire introuvable ou inactif.");
    const standard = input.standard.filter((s) => s.productId && s.qty > 0);
    for (const s of standard) must(d.products.find((p) => p.id === s.productId), "Produit du contenu type introuvable.");
    d.kits ??= [];
    if (input.id) {
      const k = kitOf(d, input.id);
      if (input.status === "fermee" && k.lines.some((l) => l.qty > 0)) fail("Videz d'abord la trousse (retour au stock ou perte) avant de la fermer.");
      Object.assign(k, { name, kind: input.kind, holderId: input.holderId || undefined, standard, note: input.note?.trim() || undefined, status: input.status ?? k.status });
      audit(d, ctx, { module: "Trousses", action: "Modification d'une trousse", target: `${k.code} ${k.name}` });
      return { message: "Trousse enregistrée.", data: k.id };
    }
    const id = uid("kit");
    d.kits.push({ id, code: nextCode(d, "kit", "TRS", 3), name, kind: input.kind, holderId: input.holderId || undefined, establishmentId: ctx.establishmentId, standard, lines: [], events: [], requests: [], status: "active", createdAt: ctx.now, note: input.note?.trim() || undefined });
    audit(d, ctx, { module: "Trousses", action: "Nouvelle trousse", target: name });
    return { message: input.kind === "trousse" ? "Trousse créée : dotez-la depuis le stock." : "Caisse créée : dotez-la depuis le stock.", data: id };
  });

/** Sortie du stock vers la trousse (un lot, une quantité). Commun à la dotation, au réapprovisionnement et au surplus de reconditionnement. */
function supply(d: DemoDB, ctx: ActionCtx, k: Kit, lotId: string, qty: number, opKey: string, extra: { requestId?: string; repackId?: string; note?: string } = {}) {
  const lot = must(d.lots.find((l) => l.id === lotId), "Lot introuvable.");
  if (lot.establishmentId !== k.establishmentId) fail("Ce lot est dans un autre établissement que la trousse.");
  const block = lotBlockReason(lot, today(ctx));
  if (block) fail(`${lot.ref} — ${block}`);
  applyMovement(d, ctx, { lotId: lot.id, type: "trousse_sortie", qty: -qty, ref: { kind: "trousse", id: k.id }, note: `Vers ${k.code} ${k.name} (sortie clinique, non vendue)`, opKey });
  const line = k.lines.find((l) => l.lotId === lot.id);
  if (line) line.qty += qty;
  else k.lines.push({ id: uid("kl"), productId: lot.productId, lotId: lot.id, lotRef: lot.ref, expiryDate: lot.expiryDate, qty, unitCost: lot.unitCost });
  k.events.unshift({ id: uid("ke"), date: ctx.now, type: "dotation", productId: lot.productId, lotId: lot.id, qty, userId: ctx.user.id, requestId: extra.requestId, repackId: extra.repackId, note: extra.note });
}

export const supplyKit: Service<{ kitId: string; lotId: string; qty: number; opKey: string; note?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...MANAGERS], "dotation des trousses");
    const k = kitOf(d, input.kitId);
    if (k.status !== "active") fail("Trousse fermée.");
    if (k.events.some((e) => e.note?.includes(`[${input.opKey}]`))) return { message: "Dotation déjà enregistrée." };
    intQty(input.qty);
    supply(d, ctx, k, input.lotId, input.qty, `kit-${input.opKey}`, { note: [input.note?.trim(), `[${input.opKey}]`].filter(Boolean).join(" ") });
    audit(d, ctx, { module: "Trousses", action: "Dotation de trousse", target: `${k.code} — ${productName(d, d.lots.find((l) => l.id === input.lotId)!.productId)}`, newValue: String(input.qty) });
    return { message: `${input.qty} ${d.products.find((p) => p.id === d.lots.find((l) => l.id === input.lotId)!.productId)?.stockUnit.toLowerCase() ?? "unité(s)"} placé(s) dans ${k.name}.` };
  });

/** Retire `qty` d'un produit de la trousse, premier périmé en premier ; renvoie les lignes touchées. */
function takeFromKit(k: Kit, productId: string, qty: number) {
  const lines = k.lines.filter((l) => l.productId === productId && l.qty > 0).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const have = lines.reduce((s, l) => s + l.qty, 0);
  if (have < qty) fail(`Il ne reste que ${have} dans la trousse.`);
  const taken: { line: KitLine; qty: number }[] = [];
  let left = qty;
  for (const l of lines) {
    if (left <= 0) break;
    const q = Math.min(l.qty, left);
    l.qty -= q;
    left -= q;
    taken.push({ line: l, qty: q });
  }
  k.lines = k.lines.filter((l) => l.qty > 0);
  return taken;
}

/** Le titulaire déclare une utilisation, idéalement liée à une intervention. */
export const recordKitUse: Service<{ kitId: string; productId: string; qty: number; link?: KitUseLink; note?: string; date?: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    const k = kitOf(d, input.kitId);
    requireHolderOrManager(ctx, k);
    intQty(input.qty);
    const taken = takeFromKit(k, input.productId, input.qty);
    const date = input.date && input.date <= ctx.now.slice(0, 10) ? `${input.date}${ctx.now.slice(10)}` : ctx.now;
    for (const t of taken) k.events.unshift({ id: uid("ke"), date, type: "utilisation", productId: input.productId, lotId: t.line.lotId, qty: t.qty, userId: ctx.user.id, link: input.link?.label.trim() ? { ...input.link, label: input.link.label.trim() } : undefined, note: input.note?.trim() || undefined });
    return { message: `Utilisation enregistrée : ${input.qty} × ${productName(d, input.productId)}.` };
  });

/** Retour au stock de la clinique (produit non utilisé, encore valable) ou perte (cassé, périmé). */
export const returnFromKit: Service<{ kitId: string; productId: string; qty: number; mode: "retour" | "perte"; note?: string; opKey: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...MANAGERS], "retours de trousse");
    const k = kitOf(d, input.kitId);
    intQty(input.qty);
    if (input.mode === "perte" && !input.note?.trim()) fail("Indiquez la raison de la perte (cassé, périmé, perdu…).");
    const taken = takeFromKit(k, input.productId, input.qty);
    taken.forEach((t, i) => {
      if (input.mode === "retour") applyMovement(d, ctx, { lotId: t.line.lotId, type: "trousse_retour", qty: t.qty, ref: { kind: "trousse", id: k.id }, note: `Retour de ${k.code} ${k.name}`, opKey: `${input.opKey}-${i}` });
      k.events.unshift({ id: uid("ke"), date: ctx.now, type: input.mode, productId: input.productId, lotId: t.line.lotId, qty: t.qty, userId: ctx.user.id, note: input.note?.trim() || undefined });
    });
    audit(d, ctx, { module: "Trousses", action: input.mode === "retour" ? "Retour de trousse au stock" : "Perte en trousse", target: `${k.code} — ${productName(d, input.productId)}`, newValue: String(input.qty), reason: input.note });
    return { message: input.mode === "retour" ? "Produit remis en stock." : "Perte enregistrée." };
  });

/**
 * Comptage de la trousse : on saisit ce qui reste réellement.
 * Un manque devient « non déclaré » (utilisé sans être noté) ; un surplus est refusé (il faudrait une dotation).
 */
export const countKit: Service<{ kitId: string; counts: { productId: string; qty: number }[]; note?: string }, number> = (db, ctx, input) =>
  produce(db, (d) => {
    const k = kitOf(d, input.kitId);
    requireHolderOrManager(ctx, k);
    let gaps = 0;
    for (const c of input.counts) {
      if (!Number.isFinite(c.qty) || c.qty < 0) fail("Quantité comptée invalide.");
      const have = k.lines.filter((l) => l.productId === c.productId).reduce((s, l) => s + l.qty, 0);
      if (c.qty > have) fail(`${productName(d, c.productId)} : ${c.qty} compté(s) pour ${have} attendu(s). Un surplus vient d'une dotation non enregistrée : prévenez le DG.`);
      const gap = have - c.qty;
      if (!gap) continue;
      for (const t of takeFromKit(k, c.productId, gap)) k.events.unshift({ id: uid("ke"), date: ctx.now, type: "ecart", productId: c.productId, lotId: t.line.lotId, qty: t.qty, userId: ctx.user.id, note: input.note?.trim() || "Constaté au comptage" });
      gaps += gap;
    }
    if (gaps) {
      audit(d, ctx, { module: "Trousses", action: "Comptage de trousse avec écart", target: `${k.code} ${k.name}`, newValue: `${gaps} unité(s) non déclarée(s)` });
      notify(d, ctx, { title: "Comptage de trousse", body: `${k.name} : ${gaps} unité(s) utilisée(s) sans déclaration.`, level: "info", link: "/stock/trousses", toRoles: ["dg"] });
    }
    return { message: gaps ? `Comptage enregistré : ${gaps} unité(s) utilisée(s) sans déclaration.` : "Comptage conforme : rien à signaler.", data: gaps };
  });

/** Ce qui manque pour revenir au contenu type. */
export const refillSuggestion = (k: Kit) =>
  k.standard.map((s) => ({ productId: s.productId, qty: Math.max(0, s.qty - k.lines.filter((l) => l.productId === s.productId).reduce((t, l) => t + l.qty, 0)) })).filter((x) => x.qty > 0);

export const requestRefill: Service<{ kitId: string; lines: { productId: string; qty: number }[]; note?: string }, string> = (db, ctx, input) =>
  produce(db, (d) => {
    const k = kitOf(d, input.kitId);
    requireHolderOrManager(ctx, k);
    const lines = input.lines.filter((l) => l.productId && l.qty > 0);
    if (!lines.length) fail("Indiquez au moins un produit et une quantité.");
    if (k.requests.some((r) => r.status === "en_attente")) fail("Une demande est déjà en attente pour cette trousse.");
    const id = uid("krq");
    k.requests.unshift({ id, code: nextCode(d, "kitRequest", "DRA"), date: ctx.now, requestedBy: ctx.user.id, lines, note: input.note?.trim() || undefined, status: "en_attente" });
    notify(d, ctx, { title: "Demande de réapprovisionnement", body: `${k.name} : ${lines.length} produit(s) demandé(s).`, level: "info", link: "/stock/trousses", toRoles: ["dg", "accueil"] });
    return { message: "Demande envoyée.", data: id };
  });

/** Sert une demande : prélève dans le stock, premier périmé en premier. Les produits manquants sont signalés. */
export const serveRefill: Service<{ kitId: string; requestId: string; lines: { productId: string; qty: number }[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...MANAGERS], "réapprovisionnement des trousses");
    const k = kitOf(d, input.kitId);
    const r = must(k.requests.find((x) => x.id === input.requestId), "Demande introuvable.");
    if (r.status !== "en_attente") fail("Demande déjà traitée.");
    const short: string[] = [];
    for (const line of input.lines.filter((l) => l.qty > 0)) {
      let left = line.qty;
      const lots = d.lots
        .filter((l) => l.productId === line.productId && l.establishmentId === k.establishmentId && l.qtyAvailable > 0 && !lotBlockReason(l, today(ctx)))
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
      for (const lot of lots) {
        if (left <= 0) break;
        const q = Math.min(lot.qtyAvailable, left);
        supply(d, ctx, k, lot.id, q, `kit-req-${r.id}-${lot.id}`, { requestId: r.id });
        left -= q;
      }
      if (left > 0) short.push(`${productName(d, line.productId)} (manque ${left})`);
    }
    r.status = "servie";
    r.decidedAt = ctx.now;
    r.decidedBy = ctx.user.id;
    r.decisionNote = short.length ? `Servie en partie : ${short.join(", ")}` : undefined;
    audit(d, ctx, { module: "Trousses", action: "Réapprovisionnement servi", target: `${k.code} — ${r.code}` });
    return { message: short.length ? `Servie en partie, stock insuffisant : ${short.join(", ")}.` : "Demande servie : la trousse est réapprovisionnée." };
  });

export const refuseRefill: Service<{ kitId: string; requestId: string; note: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...MANAGERS], "réapprovisionnement des trousses");
    const k = kitOf(d, input.kitId);
    const r = must(k.requests.find((x) => x.id === input.requestId), "Demande introuvable.");
    if (r.status !== "en_attente") fail("Demande déjà traitée.");
    if (!input.note.trim()) fail("Indiquez la raison du refus.");
    Object.assign(r, { status: "refusee", decidedAt: ctx.now, decidedBy: ctx.user.id, decisionNote: input.note.trim() });
    return { message: "Demande refusée." };
  });

/** Surplus d'un article reconditionné envoyé dans une trousse ou une caisse (sortie clinique). */
export const sendRepackSurplus: Service<{ kitId: string; lotId: string; qty: number; opKey: string }> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "accueil", "assistant"], "reconditionnement");
    const k = kitOf(d, input.kitId);
    if (k.status !== "active") fail("Trousse fermée.");
    const lot = must(d.lots.find((l) => l.id === input.lotId), "Lot introuvable.");
    const p = must(d.products.find((x) => x.id === lot.productId));
    if (!p.repack) fail("Ce lot n'est pas un article reconditionné.");
    intQty(input.qty);
    const rp = (d.repackagings ?? []).find((r) => r.childLotId === lot.id);
    supply(d, ctx, k, lot.id, input.qty, `kit-surplus-${input.opKey}`, { repackId: rp?.id, note: `Surplus de reconditionnement${rp ? ` ${rp.code}` : ""}` });
    audit(d, ctx, { module: "Trousses", action: "Surplus de reconditionnement vers trousse", target: `${k.code} — ${p.name}`, newValue: String(input.qty) });
    return { message: `${input.qty} ${p.stockUnit.toLowerCase()}(s) de ${p.name} envoyé(s) dans ${k.name}.` };
  });
