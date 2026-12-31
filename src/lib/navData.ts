/**
 * Menu de Cliva, sans icône ni React : partagé entre l'application (layout/navigation.tsx) et la console de l'éditeur,
 * qui ouvre ou ferme chaque page (lib/opening.ts). Libellés : messages/fr.json → sidebar.
 */
import type { ModuleId } from "./permissions";

export interface NavSubItem {
  key: string;
  path: string;
  module?: ModuleId;
  /** Entrée réservée au mode démo : masquée en mode API (ex. suivi des licences éditeur). */
  demoOnly?: boolean;
  /**
   * Règle d'accès propre, à la place du module :
   * - "all" : toute personne connectée (ex. Préférences) ;
   * - "backups" : DG, et Associé si la matrice lui donne la lecture d'Administration.
   */
  access?: "all" | "backups";
  /** Page de chiffres : il faut aussi le droit « Chiffres » du module. */
  figures?: boolean;
  /** Réservée au directeur général (ex. journal des connexions). */
  dgOnly?: boolean;
}

export interface NavDataItem {
  key: string;
  module: ModuleId;
  /** Autre module qui donne aussi accès à l'entrée (ex. prophylaxie : patients ou exploitations). */
  orModule?: ModuleId;
  path?: string;
  subItems?: NavSubItem[];
  /** Page de chiffres : il faut aussi le droit « Chiffres » du module. */
  figures?: boolean;
}

export interface NavDataGroup {
  key: string;
  items: NavDataItem[];
}

/** Structure de navigation Cliva (libellés dans messages/fr.json → sidebar.items). */
export const NAV_DATA: NavDataGroup[] = [

  {
    key: "pilotage",
    items: [
      { key: "overview", module: "dashboard", path: "/" },
      { key: "charts", module: "dashboard", path: "/graphiques" },
      { key: "approvals", module: "dashboard", path: "/aval" },
      { key: "help", module: "dashboard", path: "/aide" },
    ],
  },
  {
    key: "agenda",
    items: [
      {
        key: "agenda",
        module: "agenda",
        subItems: [
          { key: "agendaCalendar", path: "/agenda" },
          { key: "agendaQueue", path: "/agenda/file-attente" },
          { key: "agendaRequests", path: "/agenda/demandes" },
          { key: "agendaGoogle", path: "/agenda/google" },
        ],
      },
      { key: "clientRequests", module: "dashboard", path: "/demandes" },
    ],
  },
  {
    key: "clientele",
    items: [
      {
        key: "clients",
        module: "clients",
        subItems: [
          { key: "clientsPets", path: "/clients/compagnie" },
          { key: "clientsFarm", path: "/clients/eleveurs" },
          { key: "clientsList", path: "/clients" },
          { key: "clientsRanking", path: "/clients/classement", figures: true },
          { key: "clientsOrigins", path: "/clients/origines" },
          { key: "clientsNew", path: "/clients/nouveau" },
          { key: "clientsPreReg", path: "/clients/inscriptions" },
          { key: "clientsLegacy", path: "/clients/reprise-dossiers" },
          { key: "clientsMerge", path: "/clients/fusion" },
        ],
      },
      {
        key: "crm",
        module: "relation",
        subItems: [
          { key: "followup", path: "/relation-client/suivi" },
          { key: "tasks", path: "/relation-client" },
          { key: "reminders", path: "/relation-client/rappels" },
          { key: "interactions", path: "/relation-client/interactions" },
          { key: "birthdays", path: "/relation-client/anniversaires" },
          { key: "untaken", path: "/relation-client/non-pris" },
        ],
      },
    ],
  },
  {
    key: "clinique",
    items: [
      { key: "patients", module: "patients", path: "/patients" },
      {
        key: "consultations",
        module: "consultations",
        subItems: [
          { key: "consultationsList", path: "/consultations" },
          { key: "consultationsNew", path: "/consultations/nouvelle" },
          { key: "consultationsGroup", path: "/consultations/groupe" },
          { key: "consultationsHome", path: "/consultations/domicile" },
          { key: "clinicalCases", path: "/consultations/cas-cliniques" },
          { key: "necropsies", path: "/consultations/autopsies" },
          { key: "prescriptions", path: "/prescriptions", module: "prescriptions" },
          { key: "quickRx", path: "/prescriptions/rapide", module: "prescriptions" },
        ],
      },
      { key: "hospitalization", module: "hospitalisation", path: "/hospitalisation" },
      { key: "treatments", module: "hospitalisation", path: "/traitements" },
    ],
  },
  {
    key: "rural",
    items: [
      { key: "farms", module: "exploitations", path: "/exploitations" },
      { key: "careFollowUp", module: "exploitations", path: "/exploitations/suivi" },
      {
        key: "missions",
        module: "missions",
        subItems: [
          { key: "ruralVisits", path: "/missions" },
          { key: "ruralReports", path: "/missions/rapports" },
        ],
      },
    ],
  },
  {
    key: "toutes",
    items: [
      { key: "reproduction", module: "patients", orModule: "exploitations", path: "/reproduction" },
      {
        key: "poisoningAll",
        module: "consultations",
        subItems: [
          { key: "poisoning", path: "/intoxications" },
          { key: "farmPoisoning", path: "/exploitations/intoxications", module: "exploitations" },
        ],
      },
      {
        key: "nutritionAll",
        module: "consultations",
        subItems: [
          { key: "nutrition", path: "/alimentation" },
          { key: "farmFeed", path: "/exploitations/alimentation", module: "exploitations" },
        ],
      },
      {
        key: "preventionAdvice",
        module: "patients",
        orModule: "exploitations",
        subItems: [
          { key: "prophylaxis", path: "/prophylaxie" },
          { key: "advice", path: "/conseils" },
          { key: "vitalNorms", path: "/normes-constantes" },
          { key: "labNorms", path: "/normes-biologiques" },
        ],
      },
      { key: "campaigns", module: "consultations", path: "/campagnes" },
    ],
  },
  {
    key: "gestion",
    items: [
      {
        key: "stock",
        module: "stock",
        subItems: [
          { key: "stockSale", path: "/stock/vente" },
          { key: "stockExpress", path: "/stock/express" },
          { key: "stockOverview", path: "/stock" },
          { key: "stockCatalog", path: "/stock/catalogue" },
          { key: "stockEntry", path: "/stock/reprise" },
          { key: "stockClinic", path: "/stock/usage-clinique" },
          { key: "stockKits", path: "/stock/trousses" },
          { key: "stockCompare", path: "/stock/comparateur", figures: true },
          { key: "stockNutrition", path: "/stock/composition" },
          { key: "stockRepack", path: "/stock/reconditionnement" },
          { key: "stockLots", path: "/stock/lots" },
          { key: "stockMovements", path: "/stock/mouvements" },
          { key: "stockInventories", path: "/stock/inventaires" },
          { key: "stockTransfers", path: "/stock/transferts" },
          { key: "stockDepots", path: "/stock/depots" },
          { key: "stockMolecules", path: "/stock/molecules" },
          { key: "stockDrugIndex", path: "/stock/index-therapeutique" },
          { key: "stockCalculator", path: "/stock/calculateur" },
          { key: "stockCorrections", path: "/stock/corrections" },
          { key: "stockAlerts", path: "/stock/alertes" },
          { key: "stockExpired", path: "/stock/perimes" },
        ],
      },
      {
        key: "purchases",
        module: "achats",
        subItems: [
          { key: "purchaseOrders", path: "/achats" },
          { key: "receptions", path: "/achats/receptions" },
          { key: "suppliers", path: "/achats/fournisseurs" },
          { key: "payables", path: "/achats/dettes", figures: true },
          { key: "forecast", path: "/achats/previsions", figures: true },
        ],
      },
      {
        key: "billing",
        module: "facturation",
        subItems: [
          { key: "invoices", path: "/facturation" },
          { key: "quotes", path: "/facturation/devis" },
          { key: "tariffs", path: "/facturation/tarifs" },
          { key: "creditNotes", path: "/facturation/avoirs", figures: true },
          { key: "groupedBilling", path: "/facturation/regroupee", figures: true },
          { key: "fneInvoices", path: "/facturation/fne", figures: true },
        ],
      },
      {
        key: "finance",
        module: "finances",
        subItems: [
          { key: "financeOverview", path: "/finances", figures: true },
          { key: "payments", path: "/finances/encaissements", module: "encaissement" },
          { key: "expenses", path: "/finances/depenses" },
          { key: "fixedCharges", path: "/finances/charges-fixes", figures: true },
          { key: "projects", path: "/finances/projets", figures: true },
          { key: "financeRevenue", path: "/finances/recettes", figures: true },
          { key: "cashBoxes", path: "/finances/caisses", figures: true },
          { key: "accounts", path: "/finances/comptes", figures: true },
          { key: "bank", path: "/finances/banque", figures: true },
          { key: "pettyCash", path: "/finances/caisses-depenses", figures: true },
          { key: "fundings", path: "/finances/apports", figures: true },
          { key: "credits", path: "/finances/credits", figures: true },
          { key: "receivables", path: "/finances/creances", figures: true },
          { key: "monthClosing", path: "/finances/cloture", figures: true },
          { key: "teamBonuses", path: "/finances/primes", figures: true },
        ],
      },
      { key: "budgets", module: "dashboard", path: "/budgets", figures: true },
      { key: "equipment", module: "dashboard", path: "/materiel" },
      { key: "adminFiles", module: "documents", path: "/dossiers-admin" },
    ],
  },
  {
    key: "relation",
    items: [
      {
        key: "trainings",
        module: "formations",
        subItems: [
          { key: "trainingSessions", path: "/formations" },
          { key: "trainingContacts", path: "/formations/contacts" },
        ],
      },
      { key: "equipe", module: "dashboard", path: "/equipe" },
      { key: "teamTasks", module: "dashboard", path: "/equipe/taches" },
      { key: "staffMgmt", module: "dashboard", path: "/personnel" },
      { key: "organisation", module: "dashboard", path: "/organisation" },
      { key: "processes", module: "dashboard", path: "/processus" },
      { key: "protocols", module: "dashboard", path: "/protocoles" },
      { key: "lexicon", module: "dashboard", path: "/lexique" },
      { key: "share", module: "dashboard", path: "/partage" },
      { key: "documents", module: "documents", path: "/documents" },
      { key: "library", module: "documents", path: "/bibliotheque" },
      { key: "writtenReports", module: "documents", orModule: "relation", path: "/comptes-rendus" },
      {
        key: "reports",
        module: "rapports",
        subItems: [
          { key: "reportsDaily", path: "/rapports/journee", figures: true },
          { key: "reportsMeeting", path: "/rapports/reunion", figures: true },
          { key: "reportsMargins", path: "/rapports/marges", figures: true },
          { key: "reportsRevenue", path: "/rapports/recettes", figures: true },
          { key: "reportsBefore", path: "/rapports/avant-avec-cliva", figures: true },
          { key: "reportsStats", path: "/rapports", figures: true },
        ],
      },
      { key: "assistant", module: "ia", path: "/assistant-ia" },
    ],
  },
  {
    key: "admin",
    items: [
      {
        key: "administration",
        module: "admin",
        subItems: [
          { key: "users", path: "/administration/utilisateurs" },
          { key: "roles", path: "/administration/roles" },
          { key: "categories", path: "/administration/categories" },
          { key: "establishments", path: "/administration/etablissements" },
          { key: "settings", path: "/administration/parametres" },
          { key: "announcements", path: "/administration/annonces" },
          { key: "alertSettings", path: "/administration/alertes" },
          { key: "licences", path: "/administration/licences", demoOnly: true },
          { key: "audit", path: "/administration/journal" },
          { key: "loginLog", path: "/administration/journal-connexions", dgOnly: true },
          { key: "trash", path: "/administration/corbeille" },
          { key: "health", path: "/administration/sante" },
          { key: "backups", path: "/administration/sauvegardes", access: "backups" },
          { key: "demo", path: "/administration/demo" },
          { key: "preferences", path: "/administration/preferences", access: "all" },
        ],
      },
    ],
  },
];

/** Entrée du menu qui correspond à une adresse : le chemin le plus long qui la préfixe. */
export function navEntryForPath(pathname: string): string | null {
  let best: string | null = null;
  for (const g of NAV_DATA)
    for (const it of g.items)
      for (const p of [it.path, ...(it.subItems?.map((x) => x.path) ?? [])])
        if (p && p !== "/" && (pathname === p || pathname.startsWith(`${p}/`)) && (!best || p.length > best.length)) best = p;
  return best;
}
