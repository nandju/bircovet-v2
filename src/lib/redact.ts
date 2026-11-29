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
 *  - apports des associés et prêts (v29) : confidentiels — uniquement la
 *    direction, les associés (lecture) et la comptabilité ;
 *  - agendas individuels (v29) : visibilité de chaque événement respectée
 *    (propriétaire, participants, rôles/personnes autorisés ; « Occupé »
 *    masqué ou retiré pour les autres) ;
 *  - liaison Google Agenda (v29) : réglages et envois personnels — chacun ne
 *    reçoit que les siens (compte, calendrier, événements envoyés) ;
 *  - organigramme, processus et comptes bancaires (v29) : internes —
 *    jamais envoyés à un confrère ;
 *  - un confrère référent ne reçoit que les dossiers explicitement partagés
 *    (sharedPatientIds).
 */
import { visibleTo } from "./notifications";
import { canWith } from "./permissions";
import type { AgendaEvent, DemoDB, Expense, RoleId, User } from "./types";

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

  // Apports et prêts (v29) : direction, associés et comptabilité seulement.
  if (!canSeeFundings(db, user)) {
    const c: Partial<DemoDB> = { ...out };
    delete c.fundings;
    out = c as DemoDB;
  }

  // Agendas individuels : visibilité déclarée sur chaque événement.
  if (out.agendaEvents) out = { ...out, agendaEvents: out.agendaEvents.flatMap((e) => redactAgendaEvent(e, user)) };

  // Liaison Google Agenda : réglages et envois personnels.
  if (out.gcal) {
    const mine = out.gcal.settings?.[user.id];
    out = { ...out, gcal: { settings: mine ? { [user.id]: mine } : {}, sent: out.gcal.sent.filter((s) => s.userId === user.id) } };
  }

  // Notifications : uniquement celles adressées à cet utilisateur.
  out = { ...out, notifications: out.notifications.filter((n) => visibleTo(n, user)) };

  // Console éditeur : jamais envoyée à un compte de clinique.
  const clone: Partial<DemoDB> = { ...out };
  delete clone.platform;
  out = clone as DemoDB;

  // Confrère référent : uniquement les dossiers partagés, et rien d'interne
  // (trésorerie, organigramme, processus, agendas, liaison Google).
  if (user.roleId === "confrere") {
    const shared = new Set(user.sharedPatientIds ?? []);
    const c: Partial<DemoDB> = {
      ...out,
      patients: out.patients.filter((p) => shared.has(p.id)),
      accounts: [],
      accountTransfers: [],
      closings: [],
    };
    for (const k of ["fundings", "agendaEvents", "gcal", "orgPositions", "processes"] as const) delete c[k];
    out = c as DemoDB;
  }

  return out;
}

/** Apports des associés et prêts : direction, associés (lecture) et comptabilité. */
const FUNDING_ROLES: readonly RoleId[] = ["dg", "gerant", "associe", "comptable", "comptabilite", "assistant_comptable"];
const canSeeFundings = (db: DemoDB, user: User) =>
  FUNDING_ROLES.includes(user.roleId) && canWith(db.settings?.permissions, user.roleId, "finances", "read");

/** Visibilité d'un événement d'agenda : [] = retiré, [masqué] = « Occupé » sans détail, [entier] = visible. */
function redactAgendaEvent(e: AgendaEvent, user: User): AgendaEvent[] {
  if (e.ownerId === user.id || e.participantIds.includes(user.id)) return [e];
  const role = user.roleId;
  const full =
    e.visibility === "equipe" ||
    (e.visibility === "roles" && !!role && (e.roles ?? []).includes(role)) ||
    (e.visibility === "personnes" && (e.userIds ?? []).includes(user.id));
  if (full) return [e];
  if (e.othersSee === "occupe") {
    const masked: AgendaEvent = { id: e.id, ownerId: e.ownerId, kind: e.kind, title: "Occupé", start: e.start, end: e.end, participantIds: [], visibility: "prive", othersSee: "rien", blocksAppointments: e.blocksAppointments, createdAt: e.createdAt };
    return [masked];
  }
  return [];
}
