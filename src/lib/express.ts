import { invoiceTotal } from "./calc";
import type { Consultation, DemoDB, ID, Invoice, Prescription } from "./types";

/**
 * v136 : vente express. La consultation est notée sur papier ; on encaisse les actes et les produits tout de suite,
 * puis on relie la vente à l'animal et on remplit la fiche quand on a le temps.
 */
export interface ExpressRx {
  id: ID;
  /** Vide : médicament à acheter en pharmacie (`molecule`). */
  productId: string;
  molecule?: string;
  /** Posologie écrite par le vétérinaire. */
  dose: string;
  quantity: number;
  /** v138 : consignes propres à ce médicament. */
  note?: string;
  /** Quantité emportée et payée aujourd'hui. */
  taken: number;
}
export interface ExpressInfo {
  /** Numéro de la fiche papier. */
  ref?: string;
  owner?: string;
  phone?: string;
  pet?: string;
  species?: string;
  reason?: string;
  vetId?: ID;
  rx?: ExpressRx[];
  rxNote?: string;
  rxById?: ID;
  /** Ordonnance enregistrée au dossier. */
  orderId?: ID;
  patientId?: ID;
  /** « Pas de dossier à faire » : simple vente. */
  closedAt?: string;
  closedById?: ID;
}

export const fileOf = (db: Pick<DemoDB, "consultations">, inv: Invoice): Consultation | undefined => db.consultations.find((c) => c.invoiceId === inv.id);

export interface ExpressItem { inv: Invoice; total: number; step: "relier" | "ouvrir" | "remplir"; file?: Consultation }
/** Ce qui reste à faire après les ventes express : relier, ouvrir la fiche, la remplir. La plus ancienne d'abord. */
export function expressTodo(db: DemoDB, establishmentId?: string): ExpressItem[] {
  return db.invoices
    .filter((i) => i.express && !i.express.closedAt && !i.removedAt && i.status !== "annulee" && !i.creditNoteIds.length && (!establishmentId || i.establishmentId === establishmentId))
    .map((inv): ExpressItem | undefined => {
      const total = invoiceTotal(inv), file = fileOf(db, inv);
      if (file) return file.status === "brouillon" ? { inv, total, step: "remplir", file } : undefined;
      return { inv, total, step: inv.express!.patientId ? "ouvrir" : "relier" };
    })
    .filter((x): x is ExpressItem => !!x)
    .sort((a, b) => (a.inv.validatedAt ?? a.inv.date).localeCompare(b.inv.validatedAt ?? b.inv.date));
}

/** Ordonnance à imprimer avant que l'animal ait un dossier : mêmes lignes, numéro tiré de la vente. */
export function draftOrder(inv: Invoice): Prescription[] {
  const e = inv.express;
  return (e?.rx ?? []).map((r, i) => ({
    id: r.id, code: `P-${inv.code}-${i + 1}`, orderId: inv.id, orderCode: `· ${inv.code}`, lineNo: i + 1, orderNote: e?.rxNote, patientId: "", clientId: "", vetId: e?.vetId ?? "", authorId: e?.rxById ?? "",
    date: inv.validatedAt ?? inv.date, status: "brouillon", deliveries: [], productId: r.productId, molecule: r.molecule, external: !r.productId || undefined, quantity: r.quantity, dose: r.dose, form: "", route: "", frequency: "", duration: "", instructions: r.note ?? "",
  }) as Prescription);
}

/** Les plus vendus d'abord, pour les boutons rapides. */
export function frequent(db: DemoDB, kind: "acte" | "produit", n: number, rural = false): string[] {
  const count = new Map<string, number>();
  for (const i of db.invoices.slice(0, 600)) if (i.kind === "facture" && (!rural || i.ruralFarm)) for (const l of i.lines) { const id = kind === "acte" ? l.tariffId : l.productId; if (id) count.set(id, (count.get(id) ?? 0) + 1); }
  const all = kind === "acte" ? (db.tariffs ?? []).filter((t) => t.status === "actif").map((t) => t.id) : db.products.filter((p) => p.status === "actif" && !p.deleted && p.salePrice > 0).map((p) => p.id);
  const top = all.map((id, i) => ({ id, i, c: count.get(id) ?? 0 })).sort((a, b) => b.c - a.c || a.i - b.i);
  return (kind === "acte" && !rural ? top : top.filter((x) => x.c > 0)).slice(0, n).map((x) => x.id);
}
