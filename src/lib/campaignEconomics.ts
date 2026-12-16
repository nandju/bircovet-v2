/**
 * Bilan économique d'une campagne ou d'une action particulière :
 * recettes de la campagne, dépenses rattachées, coût des produits, marge,
 * puis l'effet dans le temps : ce que les clients touchés par la campagne ont rapporté ensuite.
 */
import { campaignStats } from "./services/campaignsService";
import { addDays } from "./format";
import type { DemoDB, Invoice } from "./types";

const lineNet = (l: Invoice["lines"][number]) => l.qty * l.unitPrice * (1 - (l.discountPct || 0) / 100);
const invNet = (i: Invoice) => i.lines.reduce((t, l) => t + lineNet(l), 0);

export const AFTER_WINDOWS = [30, 90, 180] as const;

export function campaignEconomics(db: DemoDB, id: string, today: string) {
  const c = db.campaigns?.find((x) => x.id === id);
  const s = campaignStats(db, id);
  const invoices = db.invoices.filter((i) => i.campaignId === id && i.status !== "annulee" && i.kind === "facture");
  // Coût d'achat des produits vendus pendant la campagne (prix d'achat de la fiche produit).
  const productCost = invoices.reduce((t, i) => t + i.lines.filter((l) => l.kind === "produit" && l.productId).reduce((u, l) => {
    const p = db.products.find((x) => x.id === l.productId);
    return u + l.qty * ((p?.purchasePrice ?? 0) / Math.max(1, p?.conversion ?? 1));
  }, 0), 0);
  const expenses = db.expenses.filter((e) => e.campaignId === id && e.status !== "rejetee");
  const spent = expenses.reduce((t, e) => t + e.amount, 0);
  const margin = s.billed - spent - productCost;
  // Effet dans le temps : clients touchés par la campagne, achats faits après (hors campagne).
  const clients = new Set([...s.consultations.map((x) => x.clientId), ...db.clients.filter((x) => x.campaignId === id).map((x) => x.id)]);
  const from = c?.endDate ?? c?.startDate ?? today;
  const after = db.invoices.filter((i) => clients.has(i.clientId) && i.campaignId !== id && i.kind === "facture" && i.status !== "annulee" && i.date > from);
  const windows = AFTER_WINDOWS.map((days) => {
    const end = addDays(from, days);
    const list = after.filter((i) => i.date <= end);
    const buyers = new Set(list.map((i) => i.clientId));
    return { days, revenue: list.reduce((t, i) => t + invNet(i), 0), buyers: buyers.size, invoices: list.length, complete: end <= today };
  });
  const newClients = db.clients.filter((x) => x.campaignId === id).map((x) => x.id);
  const newBack = new Set(after.filter((i) => newClients.includes(i.clientId)).map((i) => i.clientId)).size;
  return {
    stats: s,
    billed: s.billed,
    cashed: s.cashed,
    spent,
    expenses,
    productCost: Math.round(productCost),
    margin: Math.round(margin),
    perAnimal: s.animals ? Math.round(s.billed / s.animals) : 0,
    costPerAnimal: s.animals ? Math.round((spent + productCost) / s.animals) : 0,
    clients: clients.size,
    newClients: newClients.length,
    newClientsBack: newBack,
    windows,
    since: from,
    /** Recettes de la campagne + recettes induites sur 180 jours, moins les coûts. */
    total180: Math.round(margin + (windows[2]?.revenue ?? 0)),
  };
}
