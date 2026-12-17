/**
 * Primes d'équipe : chiffre d'affaires attribué à chaque personne sur un mois, avec la part faite le week-end
 * et la part faite en sortie (domicile, urgence, élevage). Les taux sont réglés par le DG ; Cliva propose,
 * le DG ajuste et valide. Rien n'est payé automatiquement.
 */
import { docTotal, isActiveInvoice, lineTotal } from "./calc";
import type { BonusExtra, BonusRules, DemoDB, Invoice, InvoiceLine } from "./types";

export const DEFAULT_BONUS_RULES: BonusRules = { weekendPct: 5, outingPct: 5, overallPct: 0, threshold: 0 };

export interface BonusFigures {
  userId: string;
  revenue: number;
  weekend: number;
  outings: number;
  /** Nombre de dossiers (factures) attribués. */
  count: number;
  /** Base de chaque rubrique ajoutée (montant en FCFA), par identifiant de rubrique. */
  extras: Record<string, number>;
  proposed: number;
}

export const BONUS_BASIS_LABEL: Record<BonusExtra["basis"], string> = {
  ordonnances: "Ordonnances délivrées en pharmacie (au prescripteur)",
  produits: "Produits vendus (pharmacie, comptoir, consultations)",
  actes: "Actes et services facturés",
  hospitalisation: "Hospitalisations facturées",
  categorie: "Une catégorie de produits",
};

function lineMatches(db: DemoDB, l: InvoiceLine, x: BonusExtra) {
  if (x.basis === "produits") return l.kind === "produit";
  if (x.basis === "actes") return l.kind === "service";
  if (x.basis === "hospitalisation") return l.source?.kind === "hospitalisation";
  if (x.basis === "categorie") return l.kind === "produit" && !!x.category && db.products.find((p) => p.id === l.productId)?.category === x.category;
  return false;
}

const isWeekend = (iso: string) => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`).getDay();
  return d === 0 || d === 6;
};

/** Qui a fait ce chiffre, et était-ce une sortie ? */
function attribution(db: DemoDB, inv: Invoice): { userId: string; outing: boolean; date: string } {
  const src = inv.kind === "avoir" && inv.originalInvoiceId ? db.invoices.find((i) => i.id === inv.originalInvoiceId) ?? inv : inv;
  const cons = db.consultations.find((c) => c.invoiceId === src.id);
  if (cons) {
    const appt = cons.appointmentId ? db.appointments.find((a) => a.id === cons.appointmentId) : undefined;
    return { userId: cons.seenById || cons.vetId, outing: cons.context === "domicile" || cons.context === "urgence" || !!appt?.home, date: cons.date };
  }
  const care = (db.careCases ?? []).find((c) => c.invoiceId === src.id);
  if (care) return { userId: care.vetId, outing: true, date: src.date };
  return { userId: src.saleInfo?.sellerId || src.authorId, outing: false, date: src.date };
}

export function bonusFigures(db: DemoDB, month: string, rules: BonusRules = DEFAULT_BONUS_RULES): BonusFigures[] {
  const map = new Map<string, BonusFigures>();
  for (const inv of db.invoices) {
    if (!inv.date.startsWith(month) || !isActiveInvoice(inv) || (inv.kind !== "facture" && inv.kind !== "avoir")) continue;
    const amount = (inv.kind === "avoir" ? -1 : 1) * docTotal(inv.lines);
    const a = attribution(db, inv);
    if (!a.userId) continue;
    const r = map.get(a.userId) ?? { userId: a.userId, revenue: 0, weekend: 0, outings: 0, count: 0, extras: {}, proposed: 0 };
    for (const x of rules.extras ?? []) {
      if (x.basis === "ordonnances") continue;
      const base = (inv.kind === "avoir" ? -1 : 1) * inv.lines.filter((l) => lineMatches(db, l, x)).reduce((s, l) => s + lineTotal(l), 0);
      if (base) r.extras[x.id] = (r.extras[x.id] ?? 0) + base;
    }
    r.revenue += amount;
    if (isWeekend(a.date)) r.weekend += amount;
    if (a.outing) r.outings += amount;
    if (inv.kind === "facture") r.count += 1;
    map.set(a.userId, r);
  }
  // Ordonnances : la valeur des médicaments délivrés revient au vétérinaire prescripteur, au mois de la délivrance.
  const rxExtras = (rules.extras ?? []).filter((x) => x.basis === "ordonnances");
  if (rxExtras.length) {
    for (const p of db.prescriptions) {
      if (p.status === "annulee" || !p.vetId) continue;
      const qty = p.deliveries.filter((d) => d.kind === "delivrance" && d.date.startsWith(month)).reduce((s, d) => s + d.qty, 0);
      if (!qty) continue;
      const price = p.unitPrice ?? db.products.find((x) => x.id === p.productId)?.salePrice ?? 0;
      const r = map.get(p.vetId) ?? { userId: p.vetId, revenue: 0, weekend: 0, outings: 0, count: 0, extras: {}, proposed: 0 };
      for (const x of rxExtras) r.extras[x.id] = (r.extras[x.id] ?? 0) + qty * price;
      map.set(p.vetId, r);
    }
  }
  const extraPart = (r: BonusFigures) => (rules.extras ?? []).reduce((s, x) => s + pct(r.extras[x.id] ?? 0, x.pct), 0);
  const pct = (x: number, p: number) => (x > 0 ? (x * p) / 100 : 0);
  return [...map.values()]
    .map((r) => ({ ...r, proposed: Math.round((pct(r.weekend, rules.weekendPct) + pct(r.outings, rules.outingPct) + pct(Math.max(0, r.revenue - (rules.threshold || 0)), rules.overallPct) + extraPart(r)) / 100) * 100 }))
    .sort((a, b) => b.revenue - a.revenue);
}
