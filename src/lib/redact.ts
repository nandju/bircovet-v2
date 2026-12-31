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
 *  - droit « Chiffres » (lettre f, v38) : un rôle (ou un sous-rôle) qui travaille dans un module SANS ce droit ne reçoit
 *    pas les montants correspondants — voir redactFigures() ;
 *  - corbeille : réservée à ceux qui lisent l'administration (elle contient des copies complètes d'éléments supprimés) ;
 *    dispositions d'accueil : chacun ne reçoit que la sienne ; charges fixes « Salaires » : comme les salaires ;
 *  - un confrère référent ne reçoit que les dossiers explicitement partagés
 *    (sharedPatientIds).
 */
import { visibleTo } from "./notifications";
import { canWith, coreRole, FIGURE_MODULES, INTAKE_ROLES, roleIn, withRoleSettings, type ModuleId } from "./permissions";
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

/**
 * Montants retirés pour un rôle sans le droit « Chiffres » d'un module (FIGURE_MODULES). Pure : ne lit que (db, user).
 * - stock : prix d'achat des articles, coût unitaire des lots (valeur du stock, marges) ;
 * - achats : prix des commandes, coûts des réceptions, factures fournisseurs (dettes) ;
 * - facturation : seuls les factures, avoirs et devis DE la personne (auteur ou vendeur) ;
 * - finances : encaissements et dépenses de la personne seulement, soldes d'ouverture, virements, clôtures, crédits,
 *   créances, apports et charges fixes retirés ; caisses de rangement limitées à ses écritures ;
 * - clients, rapports, accueil : chiffres calculés à partir des données ci-dessus (rien de plus à retirer).
 */
export function redactFigures(db: DemoDB, user: User): DemoDB {
  const perms = db.settings?.permissions;
  const subs = db.settings?.subRoles;
  const noFig = (m: ModuleId) => !!FIGURE_MODULES[m] && !canWith(perms, user.roleId, m, "figures", subs);
  let out = db;
  const set = (patch: Partial<DemoDB>) => {
    out = { ...out, ...patch };
  };
  if (noFig("stock")) {
    set({
      products: out.products.map((p) => ({ ...p, purchasePrice: 0 })),
      lots: out.lots.map((l) => ({ ...l, unitCost: 0 })),
      // v100-v105 : prix au kg des matières premières (rations chiffrées).
      ...(out.feedIngredients ? { feedIngredients: out.feedIngredients.map((i) => (i.price ? { ...i, price: undefined } : i)) } : {}),
      // v106-3 : sorties de stock des autres — sans elles, les valeurs par famille de produits ne sont pas calculables.
      movements: out.movements.filter((m) => m.userId === user.id),
    });
  }
  if (noFig("achats")) {
    set({
      purchaseOrders: out.purchaseOrders.map((po) => ({
        ...po,
        lines: po.lines.map((l) => ({ ...l, unitPrice: 0, quote: l.quote ? { ...l.quote, previousPrice: 0 } : undefined })),
        approval: po.approval ? { ...po.approval, amount: 0 } : undefined,
      })),
      receptions: out.receptions.map((r) => ({ ...r, lines: r.lines.map((l) => ({ ...l, unitCost: 0 })) })),
      ...(out.bills ? { bills: [] } : {}),
    });
  }
  // v106-3 : les dettes fournisseurs sont aussi des montants financiers — retirées sans « f » finances.
  if (!noFig("achats") && noFig("finances") && out.bills) {
    set({ bills: [] });
  }
  if (noFig("facturation")) {
    const mine = (x: { authorId: string; saleInfo?: { sellerId?: string } }) => x.authorId === user.id || x.saleInfo?.sellerId === user.id;
    // Notes de prix et estimations de mission : montants retirés sans « f » (v97).
    const docT = out.settings?.docTemplate ? { ...out.settings.docTemplate, priceNotes: [] } : undefined;
    set({
      invoices: out.invoices.filter(mine), quotes: out.quotes.filter((q) => q.authorId === user.id),
      ...(out.missions ? { missions: out.missions.map((m) => (m.estimate ? { ...m, estimate: { ...m.estimate, lines: m.estimate.lines.map((l) => ({ ...l, unitPrice: 0 })) } } : m)) } : {}),
      ...(docT ? { settings: { ...out.settings, docTemplate: docT } } : {}),
      // v106-2 : prix des forfaits d'élevage, bons et parts de reconditionnement.
      ...(out.herdTemplates ? { herdTemplates: out.herdTemplates.map((t) => ({ ...t, unitPrice: 0 })) } : {}),
      // v119 : montants des consultations (acte, vaccins et soins de chaque
      // animal) — sans « f » facturation, le total « À régler » du comptoir
      // et les prix des actes ne sont pas envoyés.
      consultations: out.consultations.map((c) => ({
        ...c,
        acts: c.acts.map((a) => ({ ...a, unitPrice: 0, floorUnit: undefined })),
        ...(c.visitGroup && c.vaccines ? { vaccines: c.vaccines.map((v) => ({ ...v, price: 0 })) } : {}),
        ...(c.visitGroup && c.administered ? { administered: c.administered.map((x) => ({ ...x, price: 0 })) } : {}),
        // v132 : montant estimé d'une visite d'avant Cliva (rapport « Avant et avec Cliva », dettes du client).
        ...(c.legacy?.amount != null ? { legacy: { ...c.legacy, amount: 0 } } : {}),
      })),
      ...(out.repackagings ? { repackagings: out.repackagings.map((r) => ({ ...r, ...(r.bons ? { bons: r.bons.map((b) => ({ ...b, unitPrice: 0 })) } : {}), ...(r.equivalence ? { equivalence: { ...r.equivalence, parts: r.equivalence.parts.map((p) => ({ ...p, amount: 0 })) } } : {}) })) } : {}),
      // v137-v141 : montants des séjours (prix de la journée, soins prévus et facturés) —
      // StayDues recalcule le reste dû et les avances à partir de ces champs.
      ...(out.hospitalizations
        ? {
            hospitalizations: out.hospitalizations.map((h) => ({
              ...h,
              dailyRate: 0,
              careActs: h.careActs.map((c) => (c.billingLine ? { ...c, billingLine: { ...c.billingLine, unitPrice: 0 } } : c)),
              ...(h.dayItems ? { dayItems: h.dayItems.map((x) => ({ ...x, unitPrice: 0 })) } : {}),
            })),
          }
        : {}),
    });
  }
  if (noFig("finances")) {
    set({
      payments: out.payments.filter((p) => p.userId === user.id),
      // v106-4 : un reçu d'annulation embarque le paiement complet (montant) — même règle.
      ...(out.voidReceipts ? { voidReceipts: out.voidReceipts.filter((r) => r.payment.userId === user.id) } : {}),
      expenses: out.expenses.filter((e) => e.requestedById === user.id).map((e) => ({ ...e, amount: 0 })),
      accounts: out.accounts.map((a) => ({ ...a, openingBalance: 0 })),
      accountTransfers: [],
      closings: [],
      credits: [],
      openingReceivables: [],
      fixedCharges: [],
      ...(out.fundings ? { fundings: [] } : {}),
      ...(out.cashBoxes ? { cashBoxes: out.cashBoxes.map((b) => ({ ...b, target: undefined, entries: b.entries.filter((e) => e.byId === user.id) })) } : {}),
      // Nouvelles collections v45 : les montants partent aussi sans le droit f.
      ...(out.monthClosings
        ? { monthClosings: out.monthClosings.map((m) => ({ ...m, snapshot: { ...m.snapshot, accounts: [], revenueHT: 0, taxes: 0, collected: 0, expenses: 0, stockValue: 0, receivables: 0, payables: 0, invoices: 0 } })) }
        : {}),
      ...(out.bonusProposals
        ? { bonusProposals: out.bonusProposals.map((b) => ({ ...b, rules: { ...b.rules, threshold: 0 }, lines: b.lines.map((l) => ({ ...l, revenue: 0, weekend: 0, outings: 0, extras: l.extras ? {} : undefined, proposed: 0, final: 0 })) })) }
        : {}),
      ...(out.bonusRules ? { bonusRules: { ...out.bonusRules, threshold: 0 } } : {}),
      ...(out.travelFees ? { travelFees: out.travelFees.map((f) => ({ ...f, amount: 0 })) } : {}),
    });
  }
  return out;
}

/** Copie de l'état filtrée pour le rôle de `user` (l'original n'est pas muté). */
export function redactForRole(db: DemoDB, user: User): DemoDB {
  // Sous-rôles et droits du DG de CET état : lus par coreRole()/roleAllows() pendant le filtrage.
  return withRoleSettings(db.settings, () => redactForRoleScoped(db, user));
}

function redactForRoleScoped(db: DemoDB, user: User): DemoDB {
  let out: DemoDB = stripDemoPasswords(db);

  // Données financières confidentielles. Les marges et résultats consolidés
  // sont RECALCULÉS par les écrans à partir des factures/paiements/dépenses —
  // qui ne peuvent pas être retirés sans casser les modules facturation/
  // finances ; leur accès reste couvert par la matrice (rapports/finances),
  // et les dépenses confidentielles n'y entrent plus que par leur montant.
  const canSeeConfidential = canWith(db.settings?.permissions, user.roleId, "salaires", "read", db.settings?.subRoles);
  if (!canSeeConfidential) {
    const clone: Partial<DemoDB> = { ...out };
    delete clone.salaries;
    out = {
      ...(clone as DemoDB),
      expenses: out.expenses.map(maskConfidential),
      ...(out.budgets ? { budgets: out.budgets.filter((b) => b.preparedById === user.id || b.status === "valide") } : {}),
    };
  }

  // Droit « Chiffres » : montants retirés là où le rôle n'a pas le droit f.
  out = redactFigures(out, user);

  // Pré-inscriptions du portail public (PRE-…) : coordonnées de personnes extérieures, réservées à l'accueil et aux soignants.
  if (out.preRegistrations && !roleIn(user.roleId, INTAKE_ROLES)) out = { ...out, preRegistrations: out.preRegistrations.filter((x) => !x.id.startsWith("PRE-")) };

  // Corbeille : copies complètes d'éléments supprimés — réservée à l'administration.
  if (out.trash && !canWith(db.settings?.permissions, user.roleId, "admin", "read", db.settings?.subRoles)) out = { ...out, trash: [] };
  // Fiches du soir (v106-3) : activité et montants encaissés de chacun — réservées à la direction (écran « Rapports › Journée »).
  if (out.staffBriefs && user.roleId !== "dg") out = { ...out, staffBriefs: [] };
  // Disposition de l'accueil : celle de la personne seulement.
  if (out.dashboardPrefs) out = { ...out, dashboardPrefs: out.dashboardPrefs.filter((d) => d.userId === user.id) };
  // Charges fixes « Salaires » : même confidentialité que les salaires.
  if (!canSeeConfidential && out.fixedCharges) out = { ...out, fixedCharges: out.fixedCharges.filter((c) => c.category !== "Salaires") };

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
const canSeeFundings = (db: DemoDB, user: User) => {
  // Un sous-rôle suit son rôle de base (coreRole), ses lettres « finances » étant de toute façon plafonnées par le parent.
  const core = coreRole(user.roleId);
  return !!core && FUNDING_ROLES.includes(core) && canWith(db.settings?.permissions, user.roleId, "finances", "read", db.settings?.subRoles);
};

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
