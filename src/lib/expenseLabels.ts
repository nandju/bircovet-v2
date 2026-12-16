/**
 * Saisie rapide des dépenses : libellés déjà utilisés (pour écrire toujours de la même façon),
 * catégorie et dernier montant retrouvés, caisse de dépenses proposée par défaut.
 */
import { normalize } from "./format";
import type { Account, DemoDB, User } from "./types";

export interface ExpenseLabel {
  label: string;
  category: string;
  detail?: string;
  lastAmount: number;
  count: number;
  lastDate: string;
}

/** Libellés des dépenses passées, du plus fréquent au moins fréquent (salaires seulement pour le DG). */
export function expenseLabels(db: DemoDB, opts: { isDG: boolean; limit?: number }): ExpenseLabel[] {
  const m = new Map<string, ExpenseLabel>();
  // db.expenses est trié du plus récent au plus ancien : la première occurrence donne le dernier montant.
  for (const e of db.expenses) {
    if (e.status === "rejetee" || (!opts.isDG && e.confidential)) continue;
    const label = e.label.trim();
    if (!label) continue;
    const k = normalize(label);
    const cur = m.get(k);
    if (cur) {
      cur.count++;
      if (e.date > cur.lastDate) Object.assign(cur, { lastDate: e.date, lastAmount: e.amount, category: e.category, detail: e.detail, label });
    } else m.set(k, { label, category: e.category, detail: e.detail, lastAmount: e.amount, count: 1, lastDate: e.date });
  }
  return [...m.values()].sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate)).slice(0, opts.limit ?? 60);
}

/** Retrouve un libellé connu, même tapé avec d'autres majuscules ou accents. */
export function findExpenseLabel(list: ExpenseLabel[], typed: string): ExpenseLabel | undefined {
  const k = normalize(typed.trim());
  return k ? list.find((l) => normalize(l.label) === k) : undefined;
}

/** Comptes sur lesquels cette personne peut dépenser (une caisse de dépenses : son titulaire ou le DG). */
export function spendableAccounts(db: DemoDB, user: Pick<User, "id" | "roleId"> | null | undefined): Account[] {
  return db.accounts.filter((a) => !a.closedAt && (a.type !== "avance" || a.holderId === user?.id || user?.roleId === "dg"));
}

/**
 * Compte proposé par défaut : la caisse de dépenses de la personne, sinon la caisse de dépenses de l'établissement,
 * sinon la caisse, sinon le premier compte.
 */
export function defaultExpenseAccount(db: DemoDB, user: Pick<User, "id" | "roleId"> | null | undefined, establishmentId?: string): string {
  const list = spendableAccounts(db, user);
  const here = (a: Account) => !establishmentId || a.establishmentId === establishmentId;
  return (
    list.find((a) => a.type === "avance" && a.holderId === user?.id)?.id ??
    list.find((a) => a.type === "avance" && here(a))?.id ??
    list.find((a) => a.type === "caisse" && here(a))?.id ??
    list.find((a) => a.type === "caisse")?.id ??
    list[0]?.id ??
    ""
  );
}

/** Mots courants → catégorie (seulement si la catégorie existe dans les paramètres de la clinique). */
const HINTS: [RegExp, string[]][] = [
  [/\b(papier|stylos?|ramettes?|encre|fournitures?|savon|detergent|javel|pain|eau minerale|sachets?)\b/, ["Fournitures"]],
  [/\b(carburant|essence|gasoil|gas-oil|moto|taxi|transport|deplacements?|peage)\b/, ["Carburant", "Transport", "Déplacements"]],
  [/\b(electricite|cie|eau|sodeci|courant)\b/, ["Électricité / eau"]],
  [/\b(credit|telephone|internet|forfait|orange|mtn|moov|communication)\b/, ["Communication"]],
  [/\b(loyer|bail)\b/, ["Loyer"]],
  [/\b(reparation|entretien|maintenance|plombier|electricien|vidange)\b/, ["Maintenance"]],
  [/\b(salaires?|paie|primes?)\b/, ["Salaires"]],
  [/\b(vaccins?|medicaments?|stock|fournisseur)\b/, ["Achats stock"]],
];

/** Catégorie probable d'un libellé nouveau : un libellé connu qui commence pareil, sinon un mot-clé, sinon une catégorie citée. */
export function guessExpenseCategory(label: string, categories: string[], known: ExpenseLabel[] = []): string | undefined {
  const t = normalize(label.trim());
  if (t.length < 3) return undefined;
  const first = t.split(/\s+/)[0];
  const near = first.length >= 4 ? known.find((k) => normalize(k.label).split(/\s+/)[0] === first && categories.includes(k.category)) : undefined;
  if (near) return near.category;
  for (const [re, cats] of HINTS) if (re.test(t)) {
    const c = cats.find((x) => categories.includes(x));
    if (c) return c;
  }
  return categories.find((c) => c.length >= 4 && t.includes(normalize(c)));
}

/** Nom du compte dans une liste : « (caisse de dépenses) » ajouté seulement si le nom ne le dit pas déjà. */
export const accountLabel = (a: Pick<Account, "name" | "type">) => (a.type === "avance" && !normalize(a.name).includes("caisse de depenses") ? `${a.name} (caisse de dépenses)` : a.name);
