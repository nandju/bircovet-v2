/** Chiffres d'un mois pour sa clôture : soldes de fin de mois, ventes, encaissements, dépenses, stock, créances, dettes. */
import { accountBalance, clientOutstanding, docTotal, isActiveInvoice, taxAmounts } from "./calc";
import { openBills } from "./payables";
import type { DemoDB, MonthClosing } from "./types";

export const monthEnd = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  return `${month}-${String(last).padStart(2, "0")}`;
};
export const prevMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y! - 1}-12` : `${y}-${String(m! - 1).padStart(2, "0")}`;
};
export const monthLabel = (month: string) => new Date(`${month}-15T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

export const CLOSING_CHECKS: { key: string; label: string; hint: string; href: string }[] = [
  { key: "caisse", label: "Caisses comptées et clôturées", hint: "Clôture de caisse du dernier jour : l'écart justifié corrige le solde.", href: "/finances/comptes" },
  { key: "banque", label: "Banque et Mobile Money rapprochés", hint: "Le solde de fin de mois de Cliva est égal au relevé.", href: "/finances/comptes" },
  { key: "depenses", label: "Dépenses du mois saisies et validées", hint: "Aucune dépense en attente datée de ce mois.", href: "/finances/depenses" },
  { key: "factures", label: "Factures validées, n° FNE saisis", hint: "Aucun brouillon ni reçu sans n° FNE à régulariser.", href: "/facturation" },
  { key: "stock", label: "Inventaire fait (au moins les produits chers)", hint: "Écarts proposés et validés par le DG.", href: "/stock/inventaires" },
  { key: "creances", label: "Créances clients relancées", hint: "Liste des impayés revue.", href: "/finances/creances" },
  { key: "dettes", label: "Dettes fournisseurs à jour", hint: "Factures reçues enregistrées, échéances connues.", href: "/achats/dettes" },
];

export function monthSnapshot(db: DemoDB, month: string, today: string): MonthClosing["snapshot"] {
  const end = monthEnd(month);
  const inMonth = (d?: string) => (d ?? "").slice(0, 7) === month;
  const inv = db.invoices.filter((i) => isActiveInvoice(i) && inMonth(i.date) && (i.kind === "facture" || i.kind === "avoir"));
  const sign = (k: string) => (k === "avoir" ? -1 : 1);
  return {
    accounts: db.accounts.filter((a) => !a.closedAt || a.closedAt.slice(0, 10) > end).map((a) => ({ id: a.id, name: a.name, balance: accountBalance(db, a.id, end) })),
    revenueHT: inv.reduce((s, i) => s + sign(i.kind) * docTotal(i.lines), 0),
    taxes: inv.reduce((s, i) => s + sign(i.kind) * taxAmounts(i).reduce((x, t) => x + t.amount, 0), 0),
    collected: db.payments.filter((p) => inMonth(p.date)).reduce((s, p) => s + p.amount, 0),
    expenses: db.expenses.filter((e) => e.status === "approuvee" && inMonth(e.date)).reduce((s, e) => s + e.amount, 0),
    stockValue: Math.round(db.lots.filter((l) => l.qtyAvailable > 0 && l.status !== "perime").reduce((s, l) => s + l.qtyAvailable * l.unitCost, 0)),
    receivables: db.clients.reduce((s, c) => s + clientOutstanding(db, c.id), 0),
    payables: openBills(db, today).reduce((s, b) => s + b.remaining, 0),
    invoices: inv.filter((i) => i.kind === "facture").length,
  };
}

/** Points à régler avant de clôturer (informatif : le DG peut clôturer quand même). */
export function closingWarnings(db: DemoDB, month: string): string[] {
  const inMonth = (d?: string) => (d ?? "").slice(0, 7) === month;
  const w: string[] = [];
  const pendingExp = db.expenses.filter((e) => e.status === "en_attente" && inMonth(e.date)).length;
  if (pendingExp) w.push(`${pendingExp} dépense(s) du mois en attente de validation.`);
  const drafts = db.invoices.filter((i) => (i.status === "brouillon" || i.status === "a_valider") && inMonth(i.date)).length;
  if (drafts) w.push(`${drafts} facture(s) du mois encore en brouillon ou à valider.`);
  const noFne = db.invoices.filter((i) => i.kind === "facture" && isActiveInvoice(i) && i.status !== "brouillon" && i.status !== "a_valider" && inMonth(i.date) && !i.fneNumber?.trim()).length;
  if (noFne) w.push(`${noFne} vente(s) du mois sans n° FNE (reçus de caisse).`);
  const caisses = db.accounts.filter((a) => a.type === "caisse" && !a.closedAt);
  const notClosed = caisses.filter((a) => !db.closings.some((c) => c.accountId === a.id && inMonth(c.date)));
  if (notClosed.length) w.push(`Caisse sans clôture ce mois-ci : ${notClosed.map((a) => a.name).join(", ")}.`);
  return w;
}
