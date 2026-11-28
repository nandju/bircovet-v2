/**
 * Filtrage des données sensibles avant envoi à un navigateur (cf. docs/AUDIT.md §3.3).
 * Fonction PURE utilisée côté serveur par GET /api/state : elle ne lit que
 * (db, user) et ne dépend d'aucun état global ni du navigateur.
 *
 * Règles :
 *  - `platform` (console éditeur : finances de toutes les cliniques) n'est
 *    JAMAIS envoyé à une clinique ;
 *  - tout champ `demoPassword` est retiré, récursivement ;
 *  - les données « salaires et résultats confidentiels » ne sont envoyées
 *    qu'aux rôles autorisés par la matrice (dg toujours ; comptable si le DG
 *    lui a ouvert le module `salaires` dans les réglages) — cf. canWith :
 *    salaires retirés, dépenses confidentielles (masse salariale) réduites à
 *    leur montant (indispensable aux soldes de comptes, sans libellé ni
 *    justificatif), budgets limités à ceux préparés par l'utilisateur et aux
 *    budgets validés (nécessaires à l'imputation des commandes et dépenses) ;
 *  - données du personnel (mêmes règles que les écrans Personnel) : hors DG,
 *    chacun ne reçoit que SES évaluations, SES objectifs et SES demandes
 *    d'absence ; des collègues, seules les absences approuvées (planning)
 *    sont transmises, sans motif ni note de décision ;
 *  - notifications : uniquement celles destinées à l'utilisateur (personne,
 *    rôle ou diffusion générale) ;
 *  - un confrère référent ne reçoit que les dossiers explicitement partagés
 *    (sharedPatientIds).
 */
import { visibleTo } from "./notifications";
import { canWith } from "./permissions";
import type { DemoDB, Expense, User } from "./types";

/** Supprime récursivement toutes les clés `demoPassword` d'une valeur JSON. */
export function stripDemoPasswords<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripDemoPasswords) as T;
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (key === "demoPassword") continue;
      out[key] = stripDemoPasswords(v);
    }
    return out as T;
  }
  return value;
}

/** Dépense confidentielle vue sans le droit « salaires » : montant seul. */
const maskConfidential = (e: Expense): Expense => {
  if (!e.confidential) return e;
  const masked: Expense = { ...e, label: "Dépense confidentielle" };
  for (const k of ["detail", "attachmentName", "attachmentDataUrl", "proofLinks", "photos"] as const) delete masked[k];
  return masked;
};

/** Copie de l'état filtrée pour le rôle de `user` (l'original n'est pas muté). */
export function redactForRole(db: DemoDB, user: User): DemoDB {
  let out: DemoDB = stripDemoPasswords(db);

  // Données financières confidentielles. Les marges et résultats consolidés
  // sont RECALCULÉS par les écrans à partir des factures/paiements/dépenses —
  // qui ne peuvent pas être retirés sans casser les modules facturation/
  // finances ; leur accès reste couvert par la matrice (rapports/finances),
  // et les dépenses confidentielles n'y entrent plus que par leur montant.
  const canSeeConfidential = canWith(db.settings?.permissions, user.roleId, "salaires", "read");
  if (!canSeeConfidential) {
    const clone: Partial<DemoDB> = { ...out };
    delete clone.salaries;
    out = {
      ...(clone as DemoDB),
      expenses: out.expenses.map(maskConfidential),
      ...(out.budgets ? { budgets: out.budgets.filter((b) => b.preparedById === user.id || b.status === "valide") } : {}),
    };
  }

  // Données du personnel : le DG voit toute l'équipe, chacun le reste pour soi.
  if (user.roleId !== "dg") {
    const mine = <T extends { userId: string }>(list?: T[]) => list?.filter((x) => x.userId === user.id);
    out = {
      ...out,
      ...(out.evaluations ? { evaluations: mine(out.evaluations) } : {}),
      ...(out.objectives ? { objectives: mine(out.objectives) } : {}),
      ...(out.leaves
        ? {
            leaves: out.leaves
              .filter((l) => l.userId === user.id || l.status === "approuvee")
              .map((l) => (l.userId === user.id ? l : { ...l, reason: "", decisionNote: undefined })),
          }
        : {}),
    };
  }

  // Notifications : uniquement celles adressées à cet utilisateur.
  out = { ...out, notifications: out.notifications.filter((n) => visibleTo(n, user)) };

  // Console éditeur : jamais envoyée à un compte de clinique.
  const clone: Partial<DemoDB> = { ...out };
  delete clone.platform;
  out = clone as DemoDB;

  // Confrère référent : uniquement les dossiers partagés avec lui.
  if (user.roleId === "confrere") {
    const shared = new Set(user.sharedPatientIds ?? []);
    out = { ...out, patients: out.patients.filter((p) => shared.has(p.id)) };
  }

  return out;
}
