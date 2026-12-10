/**
 * Charges fixes et variables. Une charge fixe revient à date régulière (loyer, salaires, électricité, internet,
 * abonnements, assurance…) : on connaît son échéance et la direction est prévenue quelques jours avant.
 */
import type { DemoDB, Expense, FixedCharge } from "./types";

/** Catégories rangées par défaut en charges fixes (le choix fait sur une dépense prime). */
const FIXED_WORDS = ["salaire", "loyer", "electric", "eau", "internet", "telephone", "abonnement", "assurance", "credit", "emprunt", "cotisation", "cnps", "impot", "taxe", "licence", "logiciel", "gardiennage", "menage", "comptab"];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function natureOf(e: Pick<Expense, "nature" | "category" | "detail" | "label" | "fixedChargeId">): "fixe" | "variable" {
  if (e.nature) return e.nature;
  if (e.fixedChargeId) return "fixe";
  const t = norm(`${e.category} ${e.detail ?? ""}`);
  return FIXED_WORDS.some((w) => t.includes(w)) ? "fixe" : "variable";
}

export const natureOfCategory = (category: string) => natureOf({ category, label: "" });

export const FREQ_MONTHS: Record<FixedCharge["frequency"], number> = { mensuel: 1, trimestriel: 3, semestriel: 6, annuel: 12 };
export const FREQ_LABELS: Record<FixedCharge["frequency"], string> = { mensuel: "Chaque mois", trimestriel: "Chaque trimestre", semestriel: "Chaque semestre", annuel: "Chaque année" };

const monthAdd = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export interface DueItem {
  charge: FixedCharge;
  period: string;
  dueDate: string;
  /** Jours avant l'échéance (négatif : en retard). */
  inDays: number;
  paid?: Expense;
  state: "payee" | "en_retard" | "a_payer" | "bientot" | "plus_tard";
}

/** Échéances d'une charge : la plus ancienne impayée (jusqu'à 3 en arrière) et la prochaine. */
export function chargeDues(db: DemoDB, c: FixedCharge, today: string): DueItem[] {
  const step = FREQ_MONTHS[c.frequency];
  const out: DueItem[] = [];
  let period = c.startMonth;
  const cur = today.slice(0, 7);
  let guard = 0;
  while (period <= monthAdd(cur, step) && guard++ < 200) {
    const dueDate = `${period}-${String(Math.min(28, Math.max(1, c.dueDay))).padStart(2, "0")}`;
    const inDays = Math.round((new Date(`${dueDate}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 864e5);
    if (inDays >= -100) {
      const paid = db.expenses.find((e) => e.fixedChargeId === c.id && e.fixedPeriod === period && e.status !== "rejetee");
      const state: DueItem["state"] = paid ? "payee" : inDays < 0 ? "en_retard" : inDays <= c.remindDays ? (inDays <= 1 ? "a_payer" : "bientot") : "plus_tard";
      out.push({ charge: c, period, dueDate, inDays, paid, state });
    }
    period = monthAdd(period, step);
  }
  return out;
}

/** Échéances à traiter : en retard, du jour, et dans la fenêtre de rappel. */
export function dueFixedCharges(db: DemoDB, today: string): DueItem[] {
  return (db.fixedCharges ?? [])
    .filter((c) => c.active)
    .flatMap((c) => chargeDues(db, c, today).filter((d) => d.state === "en_retard" || d.state === "a_payer" || d.state === "bientot"))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** Prochaine échéance (payée ou non) de chaque charge, pour la liste. */
export function nextDue(db: DemoDB, c: FixedCharge, today: string): DueItem | undefined {
  const all = chargeDues(db, c, today);
  return all.find((d) => d.state !== "payee") ?? all[all.length - 1];
}

/** Total mensuel moyen des charges fixes actives (pour le seuil de rentabilité). */
export const monthlyFixed = (db: DemoDB) => (db.fixedCharges ?? []).filter((c) => c.active).reduce((s, c) => s + c.amount / FREQ_MONTHS[c.frequency], 0);

