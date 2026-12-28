import { accountBalance, accountName, clientName } from "./calc";
import { formatXOF } from "./format";
import type { DemoDB } from "./types";

/** Une opération qui change le solde d'une caisse ou d'un compte. */
export interface JournalRow {
  id: string;
  date: string;
  kind: "Ouverture" | "Encaissement" | "Dépense" | "Fournisseur" | "Transfert" | "Apport ou prêt" | "Remboursement" | "Écart de caisse";
  label: string;
  /** Positif : entrée ; négatif : sortie. */
  amount: number;
  /** Solde juste après l'opération. */
  balance: number;
}

/**
 * v127 : toutes les opérations d'un compte, de la plus ancienne à la plus récente, avec le solde après chacune.
 * Mêmes règles que `accountBalance` (calc.ts) : le dernier solde est toujours celui affiché sur la carte du compte.
 * `seeConfidential` : sinon, le libellé d'une dépense confidentielle est masqué (le montant reste, le solde le montre déjà).
 */
export function accountJournal(db: DemoDB, accountId: string, seeConfidential: boolean): JournalRow[] {
  const acc = db.accounts.find((a) => a.id === accountId);
  if (!acc) return [];
  const rows: Omit<JournalRow, "balance">[] = [];
  const supplier = (id: string) => db.suppliers.find((s) => s.id === id)?.name ?? "Fournisseur";
  for (const p of db.payments) if (p.accountId === accountId) rows.push({ id: p.id, date: p.date, kind: "Encaissement", label: `${p.code} · ${clientName(db, p.clientId)}`, amount: p.amount });
  for (const e of db.expenses) if (e.accountId === accountId && e.status === "approuvee") rows.push({ id: e.id, date: e.date, kind: "Dépense", label: e.confidential && !seeConfidential ? "Dépense confidentielle" : `${e.code} · ${e.label}`, amount: -e.amount });
  for (const b of db.bills ?? []) for (const p of b.payments) if (p.accountId === accountId) rows.push({ id: `${b.id}-${p.id}`, date: p.date, kind: "Fournisseur", label: `${b.code} · ${supplier(b.supplierId)}`, amount: -p.amount });
  for (const c of db.closings) if (c.accountId === accountId && c.adjusted && c.counted !== c.expected) rows.push({ id: c.id, date: c.date.length > 10 ? c.date : `${c.date}T23:59:00`, kind: "Écart de caisse", label: c.note ? `Clôture : ${c.note}` : "Constaté à la clôture", amount: c.counted - c.expected });
  for (const t of db.accountTransfers) {
    if (t.fromAccountId === accountId) rows.push({ id: `${t.id}-o`, date: t.date, kind: "Transfert", label: `${t.code} vers ${accountName(db, t.toAccountId)}${t.fees ? ` (dont frais ${formatXOF(t.fees)})` : ""}`, amount: -(t.amount + t.fees) });
    if (t.toAccountId === accountId) rows.push({ id: `${t.id}-i`, date: t.date, kind: "Transfert", label: `${t.code} depuis ${accountName(db, t.fromAccountId)}`, amount: t.amount });
  }
  for (const f of db.fundings ?? []) {
    if (f.status === "annule") continue;
    if (!f.historical && f.accountId === accountId) rows.push({ id: f.id, date: f.date, kind: "Apport ou prêt", label: `${f.code} · ${f.lender}`, amount: f.amount });
    for (const r of f.repayments) if (!r.historical && r.accountId === accountId) rows.push({ id: `${f.id}-${r.id}`, date: r.date, kind: "Remboursement", label: `${f.code} · ${f.lender}`, amount: -r.amount });
  }
  // Une date sans heure se place en milieu de journée.
  const at = (d: string) => (d.length > 10 ? d.slice(0, 19) : `${d}T12:00:00`);
  rows.sort((a, b) => at(a.date).localeCompare(at(b.date)));
  // Le solde d'ouverture vient toujours en premier, même si une opération plus ancienne a été saisie ensuite.
  const first = rows[0]?.date.slice(0, 10);
  const day = (acc.openingDate ?? "").slice(0, 10);
  rows.unshift({ id: "open", date: first && (!day || first < day) ? first : day, kind: "Ouverture", label: "Solde d'ouverture", amount: acc.openingBalance });
  let s = 0;
  return rows.map((r) => ({ ...r, balance: (s += r.amount) }));
}

export interface JournalPeriod { rows: JournalRow[]; start: number; in: number; out: number; end: number }

/** Une période du journal : solde de départ, entrées, sorties, solde de fin (départ + entrées − sorties). */
export function journalPeriod(all: JournalRow[], from: string, to: string): JournalPeriod {
  const day = (r: JournalRow) => r.date.slice(0, 10);
  const before = all.filter((r) => day(r) < from);
  const inside = all.filter((r) => day(r) >= from && day(r) <= to);
  // Le solde d'ouverture n'est pas une entrée d'argent : il fait partie du solde de départ.
  const opening = inside.find((r) => r.kind === "Ouverture");
  const rows = inside.filter((r) => r !== opening);
  const start = opening ? opening.balance : (before.at(-1)?.balance ?? 0);
  const inn = rows.reduce((s, r) => s + Math.max(0, r.amount), 0), out = rows.reduce((s, r) => s + Math.max(0, -r.amount), 0);
  return { rows, start, in: inn, out, end: start + inn - out };
}

/** Contrôle : le journal retombe sur le solde du compte. */
export const journalMatches = (db: DemoDB, accountId: string) => (accountJournal(db, accountId, true).at(-1)?.balance ?? 0) === accountBalance(db, accountId);
