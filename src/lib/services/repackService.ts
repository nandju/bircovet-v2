/**
 * Reconditionnement en pharmacie : on ouvre un conditionnement d'origine (ex. flacon de 100 ml)
 * et on le répartit en unités de détail (ex. 10 × 10 ml) qui se vendent comme des articles ordinaires.
 * - Le conditionnement d'origine sort du stock (traçé « ouvert pour le détail »).
 * - Les unités entrent dans un lot qui garde le numéro de lot et la péremption d'origine
 *   (raccourcie à la durée d'utilisation après ouverture si elle est renseignée).
 * - Chaque unité porte sa part du coût d'achat : la marge se suit sans double comptage.
 */
import { accountBalance, lotBlockReason } from "../calc";
import { repackStats } from "../repack";
import { addDays, uid } from "../format";
import type { Product } from "../types";
import { audit, fail, must, nextCode, positive, produce, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";

const ROLES = ["dg", "vet", "accueil", "assistant"] as const;

export interface RepackItemInput {
  parentId: string;
  perParent: number;
  /** Contenance d'une unité de détail, ex. « 10 ml ». */
  sizeLabel: string;
  salePrice: number;
  inUseDays?: number;
}

/** Crée l'article de détail rattaché au produit d'origine (une seule fois par produit et contenance). */
export const createRepackItem: Service<RepackItemInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg", "vet", "accueil"], "création d'un article au détail");
    const parent = must(d.products.find((p) => p.id === input.parentId), "Produit d'origine introuvable.");
    if (parent.repack) fail("Ce produit est déjà un article au détail : choisissez le conditionnement d'origine.");
    if (!Number.isInteger(input.perParent) || input.perParent < 2 || input.perParent > 1000) fail("Nombre d'unités par conditionnement : entre 2 et 1000.");
    const size = input.sizeLabel.trim();
    if (!size) fail("Indiquez la contenance d'une unité (ex. 10 ml).");
    positive(input.salePrice, "Prix de vente de l'unité");
    if (input.inUseDays !== undefined && (!Number.isInteger(input.inUseDays) || input.inUseDays < 1)) fail("Durée après ouverture invalide.");
    const dup = d.products.find((p) => p.repack?.parentId === parent.id && p.repack.sizeLabel.toLowerCase() === size.toLowerCase() && p.status === "actif");
    if (dup) fail(`L'article au détail « ${dup.name} » existe déjà.`);
    const n = d.products.filter((p) => p.repack?.parentId === parent.id).length + 1;
    const id = uid("prd");
    const child: Product = {
      ...parent,
      id,
      code: `${parent.code}-D${n}`,
      // Même nom que le produit d'origine, avec la contenance : c'est ce qui apparaît sur la facture.
      name: `${parent.name} — ${size}`,
      brandName: parent.brandName ? `${parent.brandName} — ${size}` : undefined,
      purchaseUnit: size,
      stockUnit: size,
      saleUnit: size,
      conversion: 1,
      alertThreshold: 0,
      purchasePrice: Math.round(parent.purchasePrice / input.perParent),
      salePrice: Math.round(input.salePrice),
      repack: { parentId: parent.id, perParent: input.perParent, sizeLabel: size, inUseDays: input.inUseDays },
      status: "actif",
    };
    if (!child.brandName) delete child.brandName;
    d.products.push(child);
    audit(d, ctx, { module: "Pharmacie", action: "Article au détail créé", target: `${child.code} — ${child.name}`, newValue: `${input.perParent} × ${size} par ${parent.stockUnit.toLowerCase()}` });
    return { message: `Article au détail créé : ${child.name}.`, data: id };
  });

export interface RepackInput {
  childProductId: string;
  parentLotId: string;
  parentQty: number;
  note?: string;
  opKey: string;
}

/** Ouvre des conditionnements d'origine et met les unités au détail. */
export const repackLot: Service<RepackInput, string> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ROLES], "reconditionnement");
    const done = (d.repackagings ?? []).find((r) => r.note?.includes(`[${input.opKey}]`));
    if (done) return { message: "Reconditionnement déjà enregistré.", data: done.id };
    const child = must(d.products.find((p) => p.id === input.childProductId), "Article au détail introuvable.");
    const rp = child.repack ?? fail("Cet article n'est pas un article au détail.");
    const parent = must(d.products.find((p) => p.id === rp.parentId), "Produit d'origine introuvable.");
    const lot = must(d.lots.find((l) => l.id === input.parentLotId), "Lot introuvable.");
    if (lot.productId !== parent.id) fail("Ce lot n'appartient pas au produit d'origine.");
    if (lot.establishmentId !== ctx.establishmentId) fail("Ce lot est dans un autre établissement.");
    if (!Number.isInteger(input.parentQty) || input.parentQty < 1) fail(`Nombre de ${parent.stockUnit.toLowerCase()}s à ouvrir invalide.`);
    const block = lotBlockReason(lot, today(ctx));
    if (block) fail(`${lot.ref} — ${block}`);
    if (lot.qtyAvailable < input.parentQty) fail(`Quantité insuffisante sur le lot ${lot.ref} (disponible : ${lot.qtyAvailable}).`);

    const id = uid("rcd");
    const code = nextCode(d, "repack", "RCD");
    const units = input.parentQty * rp.perParent;
    const inUse = rp.inUseDays ? addDays(today(ctx), rp.inUseDays) : lot.expiryDate;
    const expiryDate = inUse < lot.expiryDate ? inUse : lot.expiryDate;
    const ref = { kind: "reconditionnement" as const, id };
    applyMovement(d, ctx, { lotId: lot.id, type: "reconditionnement_sortie", qty: -input.parentQty, ref, note: `${code} : ouvert pour la vente au détail (${units} × ${rp.sizeLabel})`, opKey: `${input.opKey}-out` });
    const childLotId = uid("lot");
    d.lots.push({ id: childLotId, ref: lot.ref, productId: child.id, supplierId: lot.supplierId, establishmentId: lot.establishmentId, location: lot.location, receivedAt: today(ctx), expiryDate, qtyReceived: 0, qtyAvailable: 0, unitCost: lot.unitCost / rp.perParent, status: "disponible" });
    applyMovement(d, ctx, { lotId: childLotId, type: "reconditionnement_entree", qty: units, ref, note: `${code} : ${input.parentQty} ${parent.stockUnit.toLowerCase()}(s) du lot ${lot.ref}`, opKey: `${input.opKey}-in` });
    d.lots.find((l) => l.id === childLotId)!.qtyReceived = units;
    (d.repackagings = d.repackagings ?? []).unshift({
      id,
      code,
      date: ctx.now,
      establishmentId: lot.establishmentId,
      parentProductId: parent.id,
      parentLotId: lot.id,
      parentQty: input.parentQty,
      childProductId: child.id,
      childLotId,
      units,
      parentUnitCost: lot.unitCost,
      parentSalePrice: parent.salePrice,
      childSalePrice: child.salePrice,
      expiryDate,
      userId: ctx.user.id,
      note: `${input.note?.trim() ? `${input.note.trim()} ` : ""}[${input.opKey}]`,
    });
    audit(d, ctx, { module: "Pharmacie", action: "Reconditionnement", target: `${code} — ${parent.name}`, newValue: `${input.parentQty} → ${units} × ${rp.sizeLabel}` });
    return { message: `${code} : ${units} unités de ${rp.sizeLabel} mises au détail (lot ${lot.ref}, péremption ${expiryDate.split("-").reverse().join("/")}).`, data: id };
  });

/** Le prix du conditionnement entier est atteint : le DG le constate (le flacon est « vendu » au sens de la gestion). */
export const validateRepackThreshold: Service<{ id: string }> = (db, ctx, { id }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "reconditionnement");
    const op = must((d.repackagings ?? []).find((x) => x.id === id), "Reconditionnement introuvable.");
    const st = repackStats(d, op);
    if (!st.reachedAt) fail("Le prix du conditionnement entier n'est pas encore atteint.");
    if (op.thresholdValidatedAt) fail("Déjà constaté.");
    op.thresholdValidatedAt = ctx.now;
    op.thresholdValidatedById = ctx.user.id;
    audit(d, ctx, { module: "Stock", action: "Reconditionnement : prix du flacon atteint", target: op.code, newValue: String(st.revenue) });
    return { message: `${st.parent?.name ?? "Conditionnement"} : prix du flacon atteint et constaté. Le surplus peut être mis de côté.` };
  });

/** Nom du compte où va le surplus des reconditionnements. */
export const REPACK_FUND = "Caisse reconditionnement";

/**
 * Met de côté le surplus (ventes au détail au-delà du prix du flacon entier) dans la caisse de reconditionnement :
 * un virement interne, sans effet sur le chiffre d'affaires (chaque vente au détail reste facturée normalement).
 */
export const setAsideRepackSurplus: Service<{ id: string; fromAccountId: string }, number> = (db, ctx, { id, fromAccountId }) =>
  produce(db, (d) => {
    requireRole(ctx, ["dg"], "reconditionnement");
    const op = must((d.repackagings ?? []).find((x) => x.id === id), "Reconditionnement introuvable.");
    if (!op.thresholdValidatedAt) fail("Constatez d'abord que le prix du flacon est atteint.");
    const st = repackStats(d, op);
    const amount = Math.max(0, st.gainVsWhole) - (op.surplusSetAside ?? 0);
    if (amount <= 0) fail("Pas de nouveau surplus à mettre de côté.");
    const from = must(d.accounts.find((a) => a.id === fromAccountId), "Compte de départ introuvable.");
    if (accountBalance(d, from.id) < amount) fail("Solde insuffisant sur ce compte.");
    let fund = d.accounts.find((a) => a.name === REPACK_FUND);
    if (!fund) {
      fund = { id: uid("acc"), name: REPACK_FUND, type: "caisse", establishmentId: from.establishmentId, openingBalance: 0, openingDate: today(ctx), provider: "", purpose: "Surplus des reconditionnements (améliorations, petites dépenses)" } as typeof from;
      d.accounts.push(fund);
    }
    const code = nextCode(d, "transfer", "VIR");
    d.accountTransfers.unshift({ id: uid("trf"), code, date: today(ctx), fromAccountId: from.id, toAccountId: fund.id, amount, fees: 0, note: `Surplus du reconditionnement ${op.code}`, userId: ctx.user.id });
    op.surplusSetAside = (op.surplusSetAside ?? 0) + amount;
    audit(d, ctx, { module: "Finances", action: "Surplus de reconditionnement mis de côté", target: op.code, newValue: String(amount) });
    return { message: `${amount.toLocaleString("fr-FR")} F mis de côté dans la « ${REPACK_FUND} ».`, data: amount };
  });
