/**
 * Primes d'équipe : chiffre d'affaires attribué à chaque personne sur un mois, avec la part faite le week-end
 * et la part faite en sortie (domicile, urgence, élevage). Les taux sont réglés par le DG ; Cliva propose,
 * le DG ajuste et valide. Rien n'est payé automatiquement.
 */
import { docTotal, isActiveInvoice } from "./calc";
import type { BonusRules, DemoDB, Invoice } from "./types";

export const DEFAULT_BONUS_RULES: BonusRules = { weekendPct: 5, outingPct: 5, overallPct: 0, threshold: 0 };

export interface BonusFigures {
  userId: string;
  revenue: number;
  weekend: number;
  outings: number;
  /** Nombre de dossiers (factures) attribués. */
  count: number;
  proposed: number;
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
    const r = map.get(a.userId) ?? { userId: a.userId, revenue: 0, weekend: 0, outings: 0, count: 0, proposed: 0 };
    r.revenue += amount;
    if (isWeekend(a.date)) r.weekend += amount;
    if (a.outing) r.outings += amount;
    if (inv.kind === "facture") r.count += 1;
    map.set(a.userId, r);
  }
  const pct = (x: number, p: number) => (x > 0 ? (x * p) / 100 : 0);
  return [...map.values()]
    .map((r) => ({ ...r, proposed: Math.round((pct(r.weekend, rules.weekendPct) + pct(r.outings, rules.outingPct) + pct(Math.max(0, r.revenue - (rules.threshold || 0)), rules.overallPct)) / 100) * 100 }))
    .sort((a, b) => b.revenue - a.revenue);
}
