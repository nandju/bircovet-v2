// État INITIAL de production : la structure complète du schéma v30, mais
// VIDE de toute donnée de démonstration. Utilisé par le seed de production
// (apps/api/prisma/seed-prod.ts) — jamais par createSeed() ni par le mode
// démo navigateur.
//
// Règle : AUCUNE valeur ne doit contenir « DEMO », « fictif » ou
// « démonstration » — un test le vérifie (scripts/test-business-rules.ts).
import type { Account, DemoDB, Establishment, Settings, User } from "./types";
import { DEFAULT_BRANDING } from "./branding";
import { SCHEMA_VERSION } from "./seed";
import { defaultPrograms } from "./prophylaxis";
import { DEFAULT_TUTORIALS } from "./tutorials";

/** Membre de l'équipe provisionné par le seed de production (hors DG). */
export interface ProdTeamMember {
  name: string;
  email: string;
  roleId: User["roleId"];
  title?: string;
  phone?: string;
}

export interface EmptyClinicInput {
  clinicName: string;
  city: string;
  phone: string;
  email: string;
  dgName: string;
  dgEmail: string;
  team?: ProdTeamMember[];
  /** « AAAA-MM-JJ » — date de création de l'état. */
  today: string;
}

/** Réglages par défaut d'une clinique réelle (numérotation FAC-/DEV-). */
export function prodSettings(input: EmptyClinicInput): Settings {
  return {
    clinicName: input.clinicName,
    legalName: input.clinicName,
    address: input.city,
    phone: input.phone,
    email: input.email,
    currency: "XOF",
    dateFormat: "dd/MM/yyyy",
    compactTables: false,
    productCategories: ["medicament", "vaccin", "antiparasitaire", "consommable", "aliment", "materiel"],
    expenseCategories: ["Achats stock", "Loyer", "Électricité / eau", "Carburant", "Maintenance", "Salaires", "Fournitures", "Communication", "Divers"],
    expiryAlertDays: 60,
    discountDelegationPct: 10,
    expenseDelegationAmount: 100000,
    reminderDefaultHours: 24,
    reminderDefaultChannel: "sms",
    vaccineReminderNote: "Les échéances de rappel sont saisies par le vétérinaire pour chaque patient ; aucune fréquence universelle n'est appliquée.",
    notifyLowStock: true,
    notifyExpiry: true,
    notifyOverdueInvoices: true,
    notifyTasks: true,
    documentFooter: "",
    invoicePrefix: "FAC",
    quotePrefix: "DEV",
    branding: { ...DEFAULT_BRANDING },
    promo: { active: false, title: "", text: "", imageDataUrl: "", link: "", from: "", to: "" },
  };
}

/**
 * Comptes d'encaissement par défaut d'un établissement — un par moyen de
 * paiement géré : espèces (caisse), Mobile Money, banque (carte, chèque,
 * virement). Soldes d'ouverture à 0, aucune donnée fictive. Utilisé par
 * createEmptyState et par l'opération système « systeme.comptes-par-defaut »
 * (réparation idempotente des cliniques existantes).
 */
export function defaultAccounts(establishmentId: string, today: string): Account[] {
  return [
    { id: `acc-caisse-${establishmentId}`, name: "Caisse principale", type: "caisse", establishmentId, openingBalance: 0, openingDate: today, provider: "Espèces" },
    { id: `acc-momo-${establishmentId}`, name: "Mobile Money", type: "mobile_money", establishmentId, openingBalance: 0, openingDate: today, provider: "Mobile Money" },
    { id: `acc-banque-${establishmentId}`, name: "Compte bancaire (carte, chèque, virement)", type: "banque", establishmentId, openingBalance: 0, openingDate: today, provider: "Banque" },
  ];
}

/**
 * Comptes par défaut MANQUANTS dans un état : pour chaque établissement,
 * chaque moyen de paiement sans aucun compte du type correspondant. Un compte
 * existant n'est jamais remplacé ; rejouer la réparation ne crée aucun
 * doublon.
 */
export function missingDefaultAccounts(db: DemoDB, today: string): Account[] {
  const out: Account[] = [];
  for (const est of db.establishments.filter((e) => e.active !== false)) {
    for (const acc of defaultAccounts(est.id, today)) {
      const exists = db.accounts.some((a) => a.establishmentId === est.id && a.type === acc.type);
      if (!exists && !out.some((a) => a.id === acc.id)) out.push(acc);
    }
  }
  return out;
}
/**
 * État de clinique VIDE et complet (v30) : un seul établissement, le DG +
 * son équipe, réglages et droits par défaut, compteurs à 0, contenus
 * produit utiles (modèles de prophylaxie, tutoriels). Aucun client, patient,
 * produit, facture, rendez-vous… ni donnée de démonstration.
 */
export function createEmptyState(input: EmptyClinicInput): DemoDB {
  const est: Establishment = {
    id: "est-1",
    name: input.clinicName,
    city: input.city,
    address: input.city,
    phone: input.phone,
    email: input.email,
    slotMinutes: 30,
    openingHours: "Lun–Sam 08:00–18:00",
    active: true,
    resources: ["Salle de consultation 1"],
    locations: ["Pharmacie — Armoire A"],
    cages: [],
  };
  const createdAt = `${input.today}T08:00:00`;
  const users: User[] = [
    {
      id: "u-dg",
      name: input.dgName,
      email: input.dgEmail.toLowerCase().trim(),
      roleId: "dg",
      establishmentId: est.id,
      title: "Direction générale",
      phone: input.phone,
      active: true,
      createdAt,
      demoPassword: "",
    },
    ...(input.team ?? []).map((m, i) => ({
      id: `u-team-${i + 1}`,
      name: m.name,
      email: m.email.toLowerCase().trim(),
      roleId: m.roleId,
      establishmentId: est.id,
      title: m.title ?? "",
      phone: m.phone ?? "",
      active: true,
      createdAt,
      demoPassword: "",
    })),
  ];
  const prophylaxisPrograms = defaultPrograms(input.today);
  const counters: Record<string, number> = {};
  for (const key of ["client", "patient", "farm", "appointment", "consultation", "prescription", "hospitalization", "mission", "invoice", "creditNote", "quote", "payment", "expense", "transfer", "credit", "po", "reception", "inventory", "stockTransfer", "session", "receivable", "product", "supplier", "lot", "care", "box", "prophyPlan", "prc"])
    counters[key] = 0;
  counters.prophyProgram = prophylaxisPrograms.length;

  return {
    schemaVersion: SCHEMA_VERSION,
    seededAt: createdAt,
    users,
    establishments: [est],
    clients: [],
    patients: [],
    farms: [],
    appointments: [],
    unavailabilities: [],
    consultations: [],
    prescriptions: [],
    hospitalizations: [],
    missions: [],
    products: [],
    lots: [],
    movements: [],
    corrections: [],
    inventories: [],
    stockTransfers: [],
    suppliers: [],
    purchaseOrders: [],
    receptions: [],
    quotes: [],
    invoices: [],
    payments: [],
    accounts: defaultAccounts(est.id, input.today),
    expenses: [],
    accountTransfers: [],
    closings: [],
    credits: [],
    openingReceivables: [],
    salaries: [],
    tasks: [],
    templates: [],
    interactions: [],
    followUps: [],
    pharma: { states: {}, drafts: [], calcLog: [], referentIds: [] },
    announcements: [],
    bills: [],
    approvals: [],
    protocols: [],
    links: [],
    alertLog: {},
    treatments: [],
    leaves: [],
    objectives: [],
    evaluations: [],
    budgets: [],
    cashBoxes: [],
    careCases: [],
    drugIndex: { entries: [], sources: [] },
    prophylaxisPrograms,
    prophylaxisPlans: [],
    // platform : absent — l'espace éditeur n'existe pas dans les données
    // d'une clinique de production.
    tutorials: [...DEFAULT_TUTORIALS],
    projects: [],
    equipment: [],
    adminFiles: [],
    adminDirectory: [],
    adminObligations: [],
    prospects: [],
    trainings: [],
    sessions: [],
    documents: [],
    audit: [
      {
        id: "aud-init",
        date: createdAt,
        userId: "u-dg",
        module: "admin",
        action: "creation",
        target: "Clinique",
        newValue: `État initial de « ${input.clinicName} » créé (mise en production).`,
      },
    ],
    notifications: [],
    syncQueue: [],
    aiConversations: [],
    consignments: [],
    // Collections du schéma v25–v29 : présentes et vides (structure sans
    // contenu fictif, comme les migrations en mode structure).
    orgPositions: [],
    processes: [],
    agendaEvents: [],
    repackagings: [],
    fundings: [],
    gcal: { settings: {}, sent: [] },
    staffPosts: [],
    meetings: [],
    licences: [],
    news: [],
    orderReviews: [],
    // Collections du schéma v43–v45 : présentes et vides (tables S7
    // correspondantes en base), comme les migrations en mode structure.
    litters: [],
    necropsies: [],
    examReports: [],
    clinicDays: [],
    lexiconTerms: [],
    monthClosings: [],
    bonusProposals: [],
    travelFees: [],
    bonusRules: { weekendPct: 5, outingPct: 5, overallPct: 0, threshold: 0 },
    settings: prodSettings(input),
    counters,
  };
}
