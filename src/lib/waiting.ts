/**
 * v140 : délais d'attente (viande, lait, œufs) écrits d'office sur tout ce qui porte un produit : ordonnance, facture,
 * bon de vente, messages, comptes rendus. Source unique : la fiche du produit. Rien n'est jamais deviné.
 */
import { addDays, formatDate } from "./format";
import type { DemoDB, Invoice, Product } from "./types";

const ALIAS: Record<string, string[]> = { bovin: ["bovin", "vache", "veau", "boeuf", "ruminant"], ovin: ["ovin", "mouton", "agneau", "brebis", "ruminant"], caprin: ["caprin", "chevre", "chevreau", "ruminant"], porcin: ["porcin", "porc", "truie"], volaille: ["volaille", "poul", "poussin", "dinde", "pintade", "canard", "caille"], lapin: ["lapin"], equide: ["equid", "equin", "cheval", "chevaux", "ane"], poisson: ["poisson", "tilapia", "silure"] };
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").toLowerCase();
const wordsOf = (p: Product) => plain(p.targetSpecies ?? "").split(/[^a-z]+/).filter(Boolean);

/** Le produit vise-t-il cette espèce ? `undefined` : sa fiche ne le dit pas. */
export function targets(p: Product, species: string): boolean | undefined {
  if (!p.targetSpecies?.trim() || !species) return undefined;
  const words = wordsOf(p);
  if (words.some((w) => /^tou(s|tes)$/.test(w))) return true;
  return (ALIAS[plain(species)] ?? [plain(species)]).some((a) => words.some((w) => w.startsWith(a)));
}

/** Animal dont la viande, le lait ou les œufs se consomment : oui, non (chien, chat, petits animaux), ou inconnu. */
export function foodAnimal(species?: string): boolean | undefined {
  const s = plain(species ?? "").trim();
  if (!s) return undefined;
  if (Object.entries(ALIAS).some(([k, list]) => s.startsWith(k) || list.some((a) => s.startsWith(a)))) return true;
  return /^(chien|chat|rongeur|hamster|cobaye|furet|perroquet|perruche|tortue|reptile|serpent|souris|rat|singe|oiseau)/.test(s) ? false : undefined;
}

export interface WaitInput {
  productId?: string;
  /** Donné ce jour-là par la clinique : la date de fin se calcule. Sans date : le délai court après la dernière dose. */
  givenOn?: string;
}

/** « viande 28 j et lait 7 j après la dernière dose », ou la date de fin si le produit a été donné. */
export function waitText(p: Product | undefined, species?: string, givenOn?: string): string | undefined {
  if (!p) return undefined;
  const food = foodAnimal(species), m = p.withdrawalMeatDays, l = p.withdrawalMilkDays;
  // Chien ou chat : inutile, sauf si le produit est fait pour l'élevage (vente notée « chien » par défaut).
  if (food === false && !Object.keys(ALIAS).some((k) => k !== "lapin" && targets(p, k))) return undefined;
  if (m == null && l == null) return food && p.category !== "vaccin" && !p.nutrition && !["aliment", "consommable", "materiel", "complement", "cmv"].includes(p.category) ? "voir la notice" : undefined;
  const s = plain(species ?? ""), milk = s.startsWith("volaille") || s.startsWith("poul") ? "œufs" : "lait";
  const rows = ([["viande", m], [milk, l]] as const).filter((x): x is readonly [typeof x[0], number] => x[1] != null);
  // Un des deux délais manque sur la fiche : on le dit, pour que personne ne croie qu'il n'y en a pas.
  const noMilk = /^(porc|lapin|poisson|equid|cheval|ane)/.test(s);
  const gap = m == null ? " ; viande : voir la notice" : l == null && !noMilk ? ` ; ${milk} : voir la notice` : "";
  if (rows.every(([, n]) => n === 0)) return rows.map(([w]) => w).join(" et ") + " : pas de délai" + gap;
  if (givenOn) return rows.map(([w, n]) => (n > 0 ? `${w} ${n} j, jusqu'au ${formatDate(addDays(givenOn.slice(0, 10), n))}` : `${w} : pas de délai`)).join(" ; ") + gap;
  return rows.map(([w, n]) => (n > 0 ? `${w} ${n} j` : `${w} 0 j`)).join(" et ") + " après la dernière dose" + gap;
}

export interface WaitRow { key: string; name: string; text: string }
export function waitRows(db: Pick<DemoDB, "products">, items: WaitInput[], species?: string): WaitRow[] {
  const out = new Map<string, WaitRow>();
  for (const x of items) {
    const p = db.products.find((y) => y.id === x.productId), text = waitText(p, species, x.givenOn), key = `${x.productId}|${x.givenOn?.slice(0, 10) ?? ""}`;
    if (p && text) out.set(key, { key, name: p.brandName ?? p.name, text });
  }
  return [...out.values()];
}
/** Pour un message : « (délai d'attente : viande 28 j après la dernière dose) », ou rien. */
export const waitNote = (db: Pick<DemoDB, "products">, productId: string | undefined, species?: string, givenOn?: string) => { const t = waitText(db.products.find((p) => p.id === productId), species, givenOn); return t ? ` (délai d'attente : ${t})` : ""; };

/** Produits cités dans un texte libre (visite d'élevage, traitement écrit à la main) : seulement si le nom entier y figure. */
export function waitsInText(db: Pick<DemoDB, "products">, text: string, species?: string, givenOn?: string): WaitRow[] {
  const flat = (x: string) => ` ${plain(x).replace(/[^a-z0-9]+/g, " ").trim()} `, hay = flat(text);
  const hit = db.products.filter((p) => p.status === "actif" && [p.brandName, p.name].some((n) => !!n && flat(n).trim().length >= 5 && hay.includes(flat(n))));
  return waitRows(db, hit.map((p) => ({ productId: p.id, givenOn })), species);
}

/** Espèce concernée par une facture, si on la connaît. Plusieurs animaux : celle dont on consomme les produits l'emporte. */
export function invoiceSpecies(db: DemoDB, inv: Invoice): string | undefined {
  const pet = (id?: string) => db.patients.find((p) => p.id === id)?.species;
  const list = [
    inv.counterTarget?.species, pet(inv.express?.patientId),
    ...db.consultations.filter((c) => c.invoiceId === inv.id || inv.lines.some((l) => l.source?.kind === "consultation" && l.source.id === c.id)).map((c) => pet(c.patientId)),
    ...db.hospitalizations.filter((h) => h.invoiceId === inv.id || inv.lines.some((l) => l.source?.kind === "hospitalisation" && l.source.id === h.id)).map((h) => pet(h.patientId)),
    ...db.prescriptions.filter((r) => r.saleInvoiceId === inv.id || r.billedInvoiceId === inv.id).map((r) => r.rural?.species ?? pet(r.patientId)),
  ].filter((x): x is string => !!x);
  const farm = inv.ruralFarm ? db.farms.find((f) => f.id === inv.ruralFarm)?.lots[0]?.species : undefined;
  return list.find((s) => foodAnimal(s)) ?? farm ?? list[0] ?? inv.express?.species ?? inv.saleInfo?.species;
}

/** Tous les produits d'une facture : vendus, et donnés par la clinique (injections, soins de troupeau, séjour). */
export function invoiceWaits(db: DemoDB, inv: Invoice): WaitRow[] {
  if (inv.kind !== "facture") return [];
  const items: WaitInput[] = inv.lines.map((l) => (l.givenProductId ? { productId: l.givenProductId, givenOn: l.givenUntil ?? inv.date } : { productId: l.productId }));
  for (const c of db.consultations) if (c.invoiceId === inv.id) for (const a of c.administered ?? []) items.push({ productId: a.productId, givenOn: c.date });
  for (const h of db.hospitalizations) for (const c of h.careActs) if (c.billingLine?.invoiceId === inv.id) {
    const id = c.productId ?? c.clinic?.productId, at = items.findIndex((x) => x.productId === id && !x.givenOn);
    if (at >= 0) items.splice(at, 1);
    items.push({ productId: id, givenOn: c.date });
  }
  for (const u of inv.herdUsage ?? []) items.push({ productId: u.productId, givenOn: inv.date });
  const species = invoiceSpecies(db, inv), rows = waitRows(db, items, species);
  // Bilan de troupeau : les actes portent le nom du produit écrit par l'équipe.
  if (inv.ruralFarm) for (const r of waitsInText(db, inv.lines.filter((l) => l.kind === "service" && !l.givenProductId).map((l) => l.label).join("\n"), species, inv.date)) if (!rows.some((x) => x.name === r.name)) rows.push(r);
  return rows;
}
