/**
 * Entrée directe en stock, sans commande ni réception fournisseur :
 * - reprise du stock déjà présent au démarrage de Cliva ;
 * - dons, échantillons, retours divers.
 * Chaque ligne crée (ou complète) un lot avec son numéro, sa péremption, sa quantité et son coût.
 * Comme ces entrées contournent le contrôle de réception, la direction est prévenue de chacune.
 */
import { formatXOF, normalize, uid } from "../format";
import type { DemoDB, Product, ProductCategory } from "../types";
import { audit, fail, must, notify, produce, requireOnline, requireRole, today, type Service } from "./core";
import { applyMovement } from "./inventoryService";

export type EntryReason = "reprise" | "don" | "autre";
export const ENTRY_REASON_LABEL: Record<EntryReason, string> = { reprise: "Reprise du stock existant", don: "Don ou échantillon", autre: "Autre entrée" };

/** Catégories pour lesquelles la péremption est obligatoire. */
export const EXPIRY_REQUIRED: ProductCategory[] = ["medicament", "vaccin", "antiparasitaire", "aliment", "complement", "cmv"];
/** Date retenue pour un article sans péremption (matériel, consommable). */
export const NO_EXPIRY = "2099-12-31";

export interface EntryLine {
  productId: string;
  lotRef: string;
  /** AAAA-MM-JJ ; vide pour un article sans péremption. */
  expiryDate: string;
  qty: number;
  /** Coût d'achat d'une unité de stock ; par défaut le prix d'achat de l'article. */
  unitCost?: number;
  location?: string;
}

export const ENTRY_ROLES = ["dg", "accueil", "assistant"] as const;

function lineError(d: DemoDB, l: EntryLine, today: string): string | null {
  const p = d.products.find((x) => x.id === l.productId);
  if (!p) return "article introuvable";
  if (!Number.isFinite(l.qty) || l.qty <= 0 || !Number.isInteger(l.qty)) return `${p.name} : quantité entière positive requise`;
  if (l.unitCost !== undefined && (!Number.isFinite(l.unitCost) || l.unitCost < 0)) return `${p.name} : coût invalide`;
  if (!l.expiryDate && EXPIRY_REQUIRED.includes(p.category)) return `${p.name} : date de péremption requise`;
  if (l.expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(l.expiryDate)) return `${p.name} : date de péremption invalide`;
  if (l.expiryDate && l.expiryDate < today) return `${p.name} (lot ${l.lotRef || "?"}) : déjà périmé, il ne peut pas entrer en stock vendable`;
  return null;
}

/** Applique les lignes au brouillon ; renvoie la quantité et la valeur entrées. */
function applyLines(d: DemoDB, ctx: Parameters<Service<unknown>>[1], lines: EntryLine[], reason: EntryReason, note: string, opKey: string) {
  const est = must(d.establishments.find((e) => e.id === ctx.establishmentId), "Établissement introuvable.");
  let qty = 0;
  let value = 0;
  lines.forEach((l, i) => {
    const p = must(d.products.find((x) => x.id === l.productId));
    const expiry = l.expiryDate || NO_EXPIRY;
    const ref = l.lotRef.trim() || `SANS-LOT-${today(ctx).replace(/-/g, "")}`;
    const cost = l.unitCost ?? p.purchasePrice;
    // Même article, même lot, même péremption dans cet établissement : on complète le lot existant.
    let lot = d.lots.find((x) => x.productId === p.id && x.establishmentId === est.id && x.ref.toLowerCase() === ref.toLowerCase() && x.expiryDate === expiry);
    if (!lot) {
      lot = { id: uid("lot"), ref, productId: p.id, supplierId: p.supplierId, establishmentId: est.id, location: l.location?.trim() || est.locations[0] || "Pharmacie", receivedAt: today(ctx), expiryDate: expiry, qtyReceived: 0, qtyAvailable: 0, unitCost: cost, status: "disponible" };
      d.lots.push(lot);
    }
    applyMovement(d, ctx, { lotId: lot.id, type: "stock_initial", qty: l.qty, note: `${ENTRY_REASON_LABEL[reason]}${note ? ` — ${note}` : ""}`, opKey: `${opKey}-${i}` });
    lot.qtyReceived += l.qty;
    qty += l.qty;
    value += l.qty * cost;
  });
  return { qty, value };
}

export const directStockEntry: Service<{ lines: EntryLine[]; reason: EntryReason; note?: string; opKey: string }, number> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ENTRY_ROLES], "entrée directe en stock");
    requireOnline(ctx, "Entrée en stock");
    if (d.movements.some((m) => m.opKey === `${input.opKey}-0`)) return { message: "Entrée déjà enregistrée.", data: 0 };
    const lines = input.lines.filter((l) => l.productId);
    if (!lines.length) fail("Ajoutez au moins une ligne (article, lot, quantité).");
    const errs = lines.map((l) => lineError(d, l, today(ctx))).filter(Boolean);
    if (errs.length) fail(`${errs[0]}${errs.length > 1 ? ` (+${errs.length - 1} autre(s) erreur(s))` : ""}.`);
    const { qty, value } = applyLines(d, ctx, lines, input.reason, input.note?.trim() ?? "", input.opKey);
    audit(d, ctx, { module: "Stock", action: "Entrée directe en stock", target: `${lines.length} ligne(s)`, newValue: `${qty} unité(s) · ${formatXOF(value)}`, reason: ENTRY_REASON_LABEL[input.reason] });
    if (ctx.user.roleId !== "dg")
      notify(d, ctx, { title: "Entrée directe en stock", body: `${ctx.user.name} : ${lines.length} ligne(s), ${qty} unité(s), ${formatXOF(value)} (${ENTRY_REASON_LABEL[input.reason].toLowerCase()}).`, level: "info", link: "/stock/mouvements", toRoles: ["dg"] });
    return { message: `${qty} unité(s) entrée(s) en stock sur ${lines.length} ligne(s) · valeur ${formatXOF(value)}.`, data: lines.length };
  });

/* ───────────── Import d'un tableau (CSV) ───────────── */

export const SHEET_HEADERS = ["code", "nom", "categorie", "lot", "peremption", "quantite", "prix_achat", "prix_vente", "unite", "emplacement"] as const;

export interface SheetRow {
  line: number;
  productId?: string;
  /** Article à créer (introuvable dans le catalogue). */
  create?: { name: string; category: ProductCategory; purchasePrice: number; salePrice: number; unit: string };
  name: string;
  lotRef: string;
  expiryDate: string;
  qty: number;
  unitCost?: number;
  location?: string;
  error?: string;
}

const CATS: Record<string, ProductCategory> = { medicament: "medicament", medicaments: "medicament", vaccin: "vaccin", vaccins: "vaccin", antiparasitaire: "antiparasitaire", antiparasitaires: "antiparasitaire", consommable: "consommable", consommables: "consommable", aliment: "aliment", aliments: "aliment", alimentation: "aliment", complement: "complement", complements: "complement", "complement alimentaire": "complement", "complements alimentaires": "complement", cmv: "cmv", "complexe mineral vitamine": "cmv", "complexe mineral-vitamine": "cmv", "mineraux vitamines": "cmv", materiel: "materiel" };

/** Lit une date de péremption : 31/12/2027, 2027-12-31, 12/2027 ou 12-2027 (fin du mois). */
export function parseExpiry(raw: string): string | null {
  const s = raw.trim();
  if (!s) return "";
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  m = /^(\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) {
    const last = new Date(Number(m[2]), Number(m[1]), 0).getDate();
    return `${m[2]}-${m[1].padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  }
  return null;
}

const num = (s: string | undefined) => {
  const v = Number((s ?? "").replace(/\s| |F(CFA)?$/gi, "").replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
};

function splitRow(row: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (c === '"') {
      if (q && row[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === sep && !q) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** Analyse le tableau collé ou importé. Les colonnes sont reconnues par leur en-tête. */
export function parseStockSheet(db: DemoDB, text: string, todayIso: string): SheetRow[] {
  const rows = text.replace(/^﻿/, "").split(/\r?\n/).filter((r) => r.trim());
  if (!rows.length) return [];
  const sep = (rows[0].match(/;/g)?.length ?? 0) >= (rows[0].match(/,/g)?.length ?? 0) ? ";" : rows[0].includes("\t") ? "\t" : ",";
  const head = splitRow(rows[0], sep).map((h) => normalize(h).replace(/[^a-z_]/g, "").replace(/^prixdachat$/, "prix_achat").replace(/^prixdevente$/, "prix_vente"));
  const col = (k: string, ...alts: string[]) => head.findIndex((h) => h === k || alts.includes(h));
  const ix = {
    code: col("code"),
    nom: col("nom", "article", "produit", "designation", "libelle"),
    cat: col("categorie", "category"),
    lot: col("lot", "numero_lot", "nlot"),
    exp: col("peremption", "expiration", "dlu", "exp"),
    qty: col("quantite", "qte", "stock"),
    pa: col("prix_achat", "pa", "cout"),
    pv: col("prix_vente", "pv", "prix"),
    unit: col("unite", "unit"),
    loc: col("emplacement", "rayon"),
  };
  if (ix.nom < 0 && ix.code < 0) return [{ line: 1, name: "", lotRef: "", expiryDate: "", qty: 0, error: "En-têtes non reconnus : il faut au moins une colonne « code » ou « nom » (téléchargez le modèle)." }];
  const byCode = new Map(db.products.map((p) => [p.code.toLowerCase(), p]));
  const byName = new Map(db.products.map((p) => [normalize(p.name), p]));
  return rows.slice(1).map((r, i): SheetRow => {
    const c = splitRow(r, sep);
    const get = (k: number) => (k >= 0 ? (c[k] ?? "") : "");
    const name = get(ix.nom);
    const p: Product | undefined = byCode.get(get(ix.code).toLowerCase()) ?? (name ? byName.get(normalize(name)) : undefined);
    const qty = num(get(ix.qty));
    const exp = parseExpiry(get(ix.exp));
    const pa = num(get(ix.pa));
    const pv = num(get(ix.pv));
    const row: SheetRow = { line: i + 2, productId: p?.id, name: p?.name ?? name, lotRef: get(ix.lot), expiryDate: exp ?? "", qty, unitCost: Number.isFinite(pa) && get(ix.pa) ? pa : undefined, location: get(ix.loc) || undefined };
    const category = CATS[normalize(get(ix.cat))] ?? p?.category ?? "medicament";
    if (!p) {
      if (!name) return { ...row, error: `article « ${get(ix.code)} » introuvable et sans nom` };
      if (!Number.isFinite(pv) || pv < 0 || !get(ix.pv)) return { ...row, error: "nouvel article : prix de vente requis" };
      row.create = { name, category, purchasePrice: Number.isFinite(pa) && pa >= 0 ? pa : 0, salePrice: pv, unit: get(ix.unit) || "Unité" };
    }
    if (exp === null) return { ...row, error: `péremption « ${get(ix.exp)} » illisible (ex. 31/12/2027 ou 12/2027)` };
    if (!(qty > 0) || !Number.isInteger(qty)) return { ...row, error: "quantité entière positive requise" };
    if (!exp && EXPIRY_REQUIRED.includes(category)) return { ...row, error: "péremption requise pour cette catégorie" };
    if (exp && exp < todayIso) return { ...row, error: "déjà périmé" };
    return row;
  });
}

/** Crée les articles manquants puis fait entrer toutes les lignes valides, en une seule opération. */
export const importStockSheet: Service<{ rows: SheetRow[]; supplierId: string; reason: EntryReason; opKey: string }, number> = (db, ctx, input) =>
  produce(db, (d) => {
    requireRole(ctx, [...ENTRY_ROLES], "import du stock");
    requireOnline(ctx, "Import du stock");
    if (d.movements.some((m) => m.opKey === `${input.opKey}-0`)) return { message: "Import déjà enregistré.", data: 0 };
    const ok = input.rows.filter((r) => !r.error);
    if (!ok.length) fail("Aucune ligne valide à importer.");
    const created = new Map<string, string>();
    if (ok.some((r) => r.create) && !d.suppliers.some((s) => s.id === input.supplierId)) fail("Choisissez le fournisseur habituel des nouveaux articles.");
    for (const r of ok) {
      if (!r.create) continue;
      const key = normalize(r.create.name);
      if (created.has(key)) continue;
      const prefix = { medicament: "MED", vaccin: "VAC", antiparasitaire: "APR", consommable: "CON", aliment: "ALI", materiel: "MAT" }[r.create.category];
      const max = d.products.filter((p) => p.code.startsWith(`${prefix}-`)).reduce((m, p) => Math.max(m, Number(p.code.split("-")[1]) || 0), 0);
      const id = uid("prd");
      d.products.unshift({ id, code: `${prefix}-${String(max + 1).padStart(3, "0")}`, name: r.create.name, category: r.create.category, description: "", purchaseUnit: r.create.unit, stockUnit: r.create.unit, saleUnit: r.create.unit, conversion: 1, alertThreshold: 2, purchasePrice: r.create.purchasePrice, salePrice: r.create.salePrice, supplierId: input.supplierId, status: "actif", form: "" });
      created.set(key, id);
    }
    const lines: EntryLine[] = ok.map((r) => ({ productId: r.productId ?? created.get(normalize(r.create!.name))!, lotRef: r.lotRef, expiryDate: r.expiryDate, qty: r.qty, unitCost: r.unitCost, location: r.location }));
    const { qty, value } = applyLines(d, ctx, lines, input.reason, "import de tableau", input.opKey);
    audit(d, ctx, { module: "Stock", action: "Import du stock", target: `${lines.length} ligne(s), ${created.size} article(s) créé(s)`, newValue: `${qty} unité(s) · ${formatXOF(value)}`, reason: ENTRY_REASON_LABEL[input.reason] });
    if (ctx.user.roleId !== "dg")
      notify(d, ctx, { title: "Import du stock", body: `${ctx.user.name} : ${lines.length} ligne(s), ${created.size} article(s) créé(s), ${formatXOF(value)}.`, level: "info", link: "/stock/mouvements", toRoles: ["dg"] });
    return { message: `${lines.length} ligne(s) importée(s) · ${created.size} article(s) créé(s) · ${qty} unité(s) · ${formatXOF(value)}.`, data: lines.length };
  });
