import {
  BedIcon,
  LayersIcon,
  ListIcon,
  BoxIcon,
  TaskIcon,
  CalenderIcon,
  CartIcon,
  ChartBarIcon,
  ContactIcon,
  DocsIcon,
  FarmIcon,
  GraduationIcon,
  GridIcon,
  PawIcon,
  PillIcon,
  SyringeIcon,
  ReceiptIcon,
  SettingsIcon,
  SparklesIcon,
  StethoscopeIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
} from "@/icons";
import type { ModuleId } from "@/lib/permissions";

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
}

export interface NavItem {
  key: string;
  icon: React.ReactNode;
  module: ModuleId;
  /** Autre module qui donne aussi accès à l'entrée (ex. prophylaxie : patients ou exploitations). */
  orModule?: ModuleId;
  path?: string;
  subItems?: NavSubItem[];
}

export interface NavGroup {
  key: string;
  items: NavItem[];
}

/** Structure de navigation Cliva (libellés dans messages/fr.json → sidebar.items). */
export const NAV_GROUPS: NavGroup[] = [
  {
    key: "plateforme",
    items: [
      { key: "editorOverview", icon: <GridIcon />, module: "plateforme", path: "/editeur" },
      { key: "editorClinics", icon: <UsersIcon />, module: "plateforme", path: "/editeur/cliniques" },
      { key: "editorLicences", icon: <WalletIcon />, module: "plateforme", path: "/editeur/licences" },
      { key: "editorCampaigns", icon: <DocsIcon />, module: "plateforme", path: "/editeur/campagnes" },
      { key: "editorOffer", icon: <WalletIcon />, module: "plateforme", path: "/editeur/offre" },
    ],
  },
  {
    key: "pilotage",
    items: [
      { key: "overview", icon: <GridIcon />, module: "dashboard", path: "/" },
      { key: "approvals", icon: <DocsIcon />, module: "dashboard", path: "/aval" },
      { key: "help", icon: <GraduationIcon />, module: "dashboard", path: "/aide" },
    ],
  },
  {
    key: "agenda",
    items: [
      {
        key: "agenda",
        icon: <CalenderIcon />,
        module: "agenda",
        subItems: [
          { key: "agendaCalendar", path: "/agenda" },
          { key: "agendaQueue", path: "/agenda/file-attente" },
          { key: "agendaRequests", path: "/agenda/demandes" },
          { key: "agendaGoogle", path: "/agenda/google" },
        ],
      },
    ],
  },
  {
    key: "clientele",
    items: [
      {
        key: "clients",
        icon: <UsersIcon />,
        module: "clients",
        subItems: [
          { key: "clientsPets", path: "/clients/compagnie" },
          { key: "clientsFarm", path: "/clients/eleveurs" },
          { key: "clientsList", path: "/clients" },
          { key: "clientsRanking", path: "/clients/classement" },
          { key: "clientsNew", path: "/clients/nouveau" },
          { key: "clientsMerge", path: "/clients/fusion" },
        ],
      },
      {
        key: "crm",
        icon: <ContactIcon />,
        module: "relation",
        subItems: [
          { key: "followup", path: "/relation-client/suivi" },
          { key: "tasks", path: "/relation-client" },
          { key: "reminders", path: "/relation-client/rappels" },
          { key: "interactions", path: "/relation-client/interactions" },
        ],
      },
    ],
  },
  {
    key: "clinique",
    items: [
      { key: "patients", icon: <PawIcon />, module: "patients", path: "/patients" },
      {
        key: "consultations",
        icon: <StethoscopeIcon />,
        module: "consultations",
        subItems: [
          { key: "consultationsList", path: "/consultations" },
          { key: "consultationsNew", path: "/consultations/nouvelle" },
          { key: "consultationsHome", path: "/consultations/domicile" },
          { key: "prescriptions", path: "/prescriptions", module: "prescriptions" },
          { key: "advice", path: "/conseils" },
        ],
      },
      { key: "hospitalization", icon: <BedIcon />, module: "hospitalisation", path: "/hospitalisation" },
      { key: "treatments", icon: <PillIcon />, module: "hospitalisation", path: "/traitements" },
      { key: "nutrition", icon: <PawIcon />, module: "consultations", path: "/alimentation" },
    ],
  },
  {
    key: "prevention",
    items: [{ key: "prophylaxis", icon: <SyringeIcon />, module: "patients", orModule: "exploitations", path: "/prophylaxie" }],
  },
  {
    key: "rural",
    items: [
      { key: "farms", icon: <FarmIcon />, module: "exploitations", path: "/exploitations" },
      { key: "careFollowUp", icon: <PillIcon />, module: "exploitations", path: "/exploitations/suivi" },
      { key: "farmFeed", icon: <FarmIcon />, module: "exploitations", path: "/exploitations/alimentation" },
      {
        key: "missions",
        icon: <TruckIcon />,
        module: "missions",
        subItems: [
          { key: "ruralVisits", path: "/missions" },
          { key: "ruralReports", path: "/missions/rapports" },
        ],
      },
    ],
  },
  {
    key: "gestion",
    items: [
      {
        key: "stock",
        icon: <PillIcon />,
        module: "stock",
        subItems: [
          { key: "stockSale", path: "/stock/vente" },
          { key: "stockOverview", path: "/stock" },
          { key: "stockCatalog", path: "/stock/catalogue" },
          { key: "stockEntry", path: "/stock/reprise" },
          { key: "stockClinic", path: "/stock/usage-clinique" },
          { key: "stockKits", path: "/stock/trousses" },
          { key: "stockCompare", path: "/stock/comparateur" },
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
        ],
      },
      {
        key: "purchases",
        icon: <CartIcon />,
        module: "achats",
        subItems: [
          { key: "purchaseOrders", path: "/achats" },
          { key: "receptions", path: "/achats/receptions" },
          { key: "suppliers", path: "/achats/fournisseurs" },
          { key: "payables", path: "/achats/dettes" },
          { key: "forecast", path: "/achats/previsions" },
        ],
      },
      {
        key: "billing",
        icon: <ReceiptIcon />,
        module: "facturation",
        subItems: [
          { key: "invoices", path: "/facturation" },
          { key: "quotes", path: "/facturation/devis" },
          { key: "tariffs", path: "/facturation/tarifs" },
          { key: "creditNotes", path: "/facturation/avoirs" },
          { key: "groupedBilling", path: "/facturation/regroupee" },
          { key: "fneInvoices", path: "/facturation/fne" },
        ],
      },
      {
        key: "finance",
        icon: <WalletIcon />,
        module: "finances",
        subItems: [
          { key: "financeOverview", path: "/finances" },
          { key: "payments", path: "/finances/encaissements" },
          { key: "expenses", path: "/finances/depenses" },
          { key: "projects", path: "/finances/projets" },
          { key: "financeRevenue", path: "/finances/recettes" },
          { key: "cashBoxes", path: "/finances/caisses" },
          { key: "accounts", path: "/finances/comptes" },
          { key: "bank", path: "/finances/banque" },
          { key: "pettyCash", path: "/finances/caisses-depenses" },
          { key: "fundings", path: "/finances/apports" },
          { key: "credits", path: "/finances/credits" },
          { key: "receivables", path: "/finances/creances" },
        ],
      },
      { key: "budgets", icon: <WalletIcon />, module: "dashboard", path: "/budgets" },
      { key: "equipment", icon: <BoxIcon />, module: "dashboard", path: "/materiel" },
      { key: "adminFiles", icon: <DocsIcon />, module: "documents", path: "/dossiers-admin" },
    ],
  },
  {
    key: "relation",
    items: [
      {
        key: "trainings",
        icon: <GraduationIcon />,
        module: "formations",
        subItems: [
          { key: "trainingSessions", path: "/formations" },
          { key: "trainingContacts", path: "/formations/contacts" },
        ],
      },
      { key: "equipe", icon: <UsersIcon />, module: "dashboard", path: "/equipe" },
      { key: "teamTasks", icon: <TaskIcon />, module: "dashboard", path: "/equipe/taches" },
      { key: "staffMgmt", icon: <ContactIcon />, module: "dashboard", path: "/personnel" },
      { key: "organisation", icon: <LayersIcon />, module: "dashboard", path: "/organisation" },
      { key: "processes", icon: <ListIcon />, module: "dashboard", path: "/processus" },
      { key: "protocols", icon: <DocsIcon />, module: "dashboard", path: "/protocoles" },
      { key: "documents", icon: <DocsIcon />, module: "documents", path: "/documents" },
      {
        key: "reports",
        icon: <ChartBarIcon />,
        module: "rapports",
        subItems: [
          { key: "reportsMeeting", path: "/rapports/reunion" },
          { key: "reportsMargins", path: "/rapports/marges" },
          { key: "reportsRevenue", path: "/rapports/recettes" },
          { key: "reportsStats", path: "/rapports" },
        ],
      },
      { key: "assistant", icon: <SparklesIcon />, module: "ia", path: "/assistant-ia" },
    ],
  },
  {
    key: "admin",
    items: [
      {
        key: "administration",
        icon: <SettingsIcon />,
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
          { key: "health", path: "/administration/sante" },
          { key: "backups", path: "/administration/sauvegardes", access: "backups" },
          { key: "demo", path: "/administration/demo" },
          { key: "preferences", path: "/administration/preferences", access: "all" },
        ],
      },
    ],
  },
];

/** Second module qui ouvre aussi une route (entrée partagée entre compagnie et rente). */
export function altModuleForPath(pathname: string): ModuleId | null {
  for (const g of NAV_GROUPS)
    for (const it of g.items)
      if (it.orModule && it.path && (pathname === it.path || pathname.startsWith(`${it.path}/`))) return it.orModule;
  return null;
}

/** Module associé à une route (pour la protection de navigation simulée). */
export function moduleForPath(pathname: string): ModuleId | null {
  if (pathname === "/" || pathname === "") return "dashboard";
  if (pathname.startsWith("/profil")) return null;
  if (pathname.startsWith("/administration/preferences")) return null; // préférences (et démo) accessibles à tous
  if (pathname.startsWith("/administration/sauvegardes")) return null; // règle propre : canDownloadBackup (page)
  if (pathname.startsWith("/prescriptions")) return "prescriptions";
  for (const g of NAV_GROUPS)
    for (const it of g.items) {
      const paths = [it.path, ...(it.subItems?.map((s) => s.path) ?? [])].filter((p): p is string => !!p && p !== "/");
      if (paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return it.module;
    }
  return null;
}
