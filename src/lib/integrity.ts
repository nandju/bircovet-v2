/**
 * Contrôle d'intégrité des données : repère les incohérences laissées par un bug
 * (stock négatif, référence vers un élément disparu…) sans rien modifier.
 */
import { accountBalance, invoiceBalance } from "./calc";
import type { DemoDB } from "./types";

export interface IntegrityIssue {
  level: "erreur" | "attention";
  label: string;
  count: number;
  examples: string[];
}

export function checkIntegrity(db: DemoDB): IntegrityIssue[] {
  const out: IntegrityIssue[] = [];
  const add = (level: IntegrityIssue["level"], label: string, items: string[]) => {
    if (items.length) out.push({ level, label, count: items.length, examples: items.slice(0, 5) });
  };
  const has = <T extends { id: string }>(list: T[]) => {
    const s = new Set(list.map((x) => x.id));
    return (id?: string) => !id || s.has(id);
  };
  const product = has(db.products);
  const client = has(db.clients);
  const patient = has(db.patients);
  const lot = has(db.lots);
  const account = has(db.accounts);

  add("erreur", "Lots de stock avec une quantité négative", db.lots.filter((l) => l.qtyAvailable < 0).map((l) => `${l.ref} (${l.qtyAvailable})`));
  add("erreur", "Lots rattachés à un produit disparu", db.lots.filter((l) => !product(l.productId)).map((l) => l.ref));
  add("erreur", "Mouvements de stock vers un lot disparu", db.movements.filter((m) => !lot(m.lotId)).map((m) => m.id));
  add("erreur", "Factures d'un client disparu", db.invoices.filter((i) => !client(i.clientId)).map((i) => i.code));
  add("erreur", "Animaux sans propriétaire connu", db.patients.filter((p) => !client(p.ownerId)).map((p) => p.name));
  add("erreur", "Consultations d'un animal disparu", db.consultations.filter((c) => !patient(c.patientId)).map((c) => c.code));
  add("erreur", "Paiements sur un compte disparu", db.payments.filter((p) => !account(p.accountId)).map((p) => p.id));
  add("erreur", "Flacons entamés incohérents", (db.openContainers ?? []).filter((c) => c.remaining < 0 || c.remaining > c.capacity).map((c) => c.lotRef));
  add("attention", "Caisses ou comptes à découvert", db.accounts.filter((a) => a.type !== "banque" && accountBalance(db, a.id) < 0).map((a) => `${a.name} (${Math.round(accountBalance(db, a.id)).toLocaleString("fr-FR")} F)`));
  add("attention", "Factures payées au-delà de leur montant", db.invoices.filter((i) => i.kind !== "avoir" && invoiceBalance(db, i) < -1).map((i) => i.code));
  return out;
}
