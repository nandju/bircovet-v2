import {
  BoltIcon,
  PieChartIcon,
  ChatIcon,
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
import { currentRole, hiddenPages, type ModuleId, type PermAction } from "@/lib/permissions";
import type { RoleId } from "@/lib/types";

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

export interface NavItem {
  key: string;
  icon: React.ReactNode;
  module: ModuleId;
  /** Autre module qui donne aussi accès à l'entrée (ex. prophylaxie : patients ou exploitations). */
  orModule?: ModuleId;
  path?: string;
  subItems?: NavSubItem[];
  /** Page de chiffres : il faut aussi le droit « Chiffres » du module. */
  figures?: boolean;
}

export interface NavGroup {
  key: string;
  items: NavItem[];
}

/** Structure de navigation Cliva (libellés dans messages/fr.json → sidebar.items). */
export const NAV_GROUPS: NavGroup[] = [

  {
    key: "pilotage",
    items: [
      { key: "overview", icon: <GridIcon />, module: "dashboard", path: "/" },
      { key: "charts", icon: <PieChartIcon />, module: "dashboard", path: "/graphiques" },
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
      { key: "clientRequests", icon: <ChatIcon />, module: "dashboard", path: "/demandes" },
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
        icon: <ContactIcon />,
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
      { key: "patients", icon: <PawIcon />, module: "patients", path: "/patients" },
      {
        key: "consultations",
        icon: <StethoscopeIcon />,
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
      { key: "poisoning", icon: <BoltIcon />, module: "consultations", path: "/intoxications" },
      { key: "hospitalization", icon: <BedIcon />, module: "hospitalisation", path: "/hospitalisation" },
      { key: "treatments", icon: <PillIcon />, module: "hospitalisation", path: "/traitements" },
      { key: "nutrition", icon: <PawIcon />, module: "consultations", path: "/alimentation" },
      { key: "campaigns", icon: <SyringeIcon />, module: "consultations", path: "/campagnes" },
    ],
  },
  {
    key: "prevention",
    items: [
      {
        key: "preventionAdvice",
        icon: <SyringeIcon />,
        module: "patients",
        orModule: "exploitations",
        subItems: [
          { key: "prophylaxis", path: "/prophylaxie" },
          { key: "advice", path: "/conseils" },
          { key: "vitalNorms", path: "/normes-constantes" },
          { key: "labNorms", path: "/normes-biologiques" },
        ],
      },
    ],
  },
  {
    key: "rural",
    items: [
      { key: "farms", icon: <FarmIcon />, module: "exploitations", path: "/exploitations" },
      { key: "careFollowUp", icon: <PillIcon />, module: "exploitations", path: "/exploitations/suivi" },
      { key: "farmFeed", icon: <FarmIcon />, module: "exploitations", path: "/exploitations/alimentation" },
      { key: "farmPoisoning", icon: <BoltIcon />, module: "exploitations", path: "/exploitations/intoxications" },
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
        icon: <CartIcon />,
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
        icon: <ReceiptIcon />,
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
        icon: <WalletIcon />,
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
      { key: "budgets", icon: <WalletIcon />, module: "dashboard", path: "/budgets", figures: true },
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
      { key: "lexicon", icon: <GraduationIcon />, module: "dashboard", path: "/lexique" },
      { key: "share", icon: <LayersIcon />, module: "dashboard", path: "/partage" },
      { key: "documents", icon: <DocsIcon />, module: "documents", path: "/documents" },
      { key: "library", icon: <DocsIcon />, module: "documents", path: "/bibliotheque" },
      { key: "writtenReports", icon: <DocsIcon />, module: "documents", orModule: "relation", path: "/comptes-rendus" },
      {
        key: "reports",
        icon: <ChartBarIcon />,
        module: "rapports",
        subItems: [
          { key: "reportsDaily", path: "/rapports/journee", figures: true },
          { key: "reportsMeeting", path: "/rapports/reunion", figures: true },
          { key: "reportsMargins", path: "/rapports/marges", figures: true },
          { key: "reportsRevenue", path: "/rapports/recettes", figures: true },
          { key: "reportsStats", path: "/rapports", figures: true },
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

/** Second module qui ouvre aussi une route (entrée partagée entre compagnie et rente). */
export function altModuleForPath(pathname: string): ModuleId | null {
  if (pathname === "/finances/encaissements") return "encaissement";
  for (const g of NAV_GROUPS)
    for (const it of g.items)
      if (it.orModule && it.path && (pathname === it.path || pathname.startsWith(`${it.path}/`))) return it.orModule;
  return null;
}

/** Page de chiffres : module dont il faut le droit « Chiffres » pour ouvrir cette route (null : aucune condition). */
export function figuresForPath(pathname: string): ModuleId | null {
  let best: { path: string; module: ModuleId } | null = null;
  for (const g of NAV_GROUPS)
    for (const it of g.items) {
      const entries = [...(it.path ? [{ path: it.path, figures: it.figures, module: it.module }] : []), ...(it.subItems ?? []).map((x) => ({ path: x.path, figures: x.figures, module: x.module ?? it.module }))];
      for (const e of entries) if (e.path !== "/" && (pathname === e.path || pathname.startsWith(`${e.path}/`)) && (!best || e.path.length > best.path.length)) best = { path: e.path, module: e.figures ? e.module : (null as unknown as ModuleId) };
    }
  return best?.module ?? null;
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

/** Entrée du menu (page ou sous-module) qui correspond à une adresse : le chemin le plus long qui la préfixe. */
export function navEntryForPath(pathname: string): string | null {
  let best: string | null = null;
  for (const g of NAV_GROUPS)
    for (const it of g.items)
      for (const p of [it.path, ...(it.subItems?.map((x) => x.path) ?? [])])
        if (p && p !== "/" && (pathname === p || pathname.startsWith(`${p}/`)) && (!best || p.length > best.length)) best = p;
  return best;
}

/** Sous-module masqué pour ce rôle par le DG (Rôles et autorisations → Pages du menu). */
export function pageHidden(role: RoleId | undefined, pathname: string): boolean {
  const hidden = hiddenPages(role);
  if (!hidden.length) return false;
  const entry = navEntryForPath(pathname.split(/[?#]/)[0] || "/");
  return !!entry && hidden.includes(entry);
}

/** Ce profil peut-il ouvrir cette adresse (module, module de secours, droit « Chiffres », page non masquée) ? Sert à masquer les raccourcis inutiles. */
export function canOpenPath(can: (m: ModuleId, a?: PermAction) => boolean, href: string): boolean {
  const path = href.split(/[?#]/)[0] || "/";
  const mod = moduleForPath(path);
  const alt = altModuleForPath(path);
  const fig = figuresForPath(path);
  return (!mod || can(mod) || (!!alt && can(alt))) && (!fig || can(fig, "figures")) && !pageHidden(currentRole(), path);
}
