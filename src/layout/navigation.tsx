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
import { NAV_DATA, navEntryForPath, type NavDataItem } from "@/lib/navData";
import type { RoleId } from "@/lib/types";

export type { NavSubItem } from "@/lib/navData";
export interface NavItem extends NavDataItem {
  icon: React.ReactNode;
  /** Page ajoutée par l'éditeur : libellé donné par la console. */
  label?: string;
}
export interface NavGroup {
  key: string;
  label?: string;
  items: NavItem[];
}

const ICONS: Record<string, React.ReactNode> = {
  overview: <GridIcon />,
  charts: <PieChartIcon />,
  approvals: <DocsIcon />,
  help: <GraduationIcon />,
  agenda: <CalenderIcon />,
  clientRequests: <ChatIcon />,
  clients: <UsersIcon />,
  crm: <ContactIcon />,
  patients: <PawIcon />,
  reproduction: <PawIcon />,
  consultations: <StethoscopeIcon />,
  hospitalization: <BedIcon />,
  treatments: <PillIcon />,
  campaigns: <SyringeIcon />,
  preventionAdvice: <SyringeIcon />,
  farms: <FarmIcon />,
  careFollowUp: <PillIcon />,
  missions: <TruckIcon />,
  stock: <PillIcon />,
  purchases: <CartIcon />,
  billing: <ReceiptIcon />,
  finance: <WalletIcon />,
  budgets: <WalletIcon />,
  equipment: <BoxIcon />,
  adminFiles: <DocsIcon />,
  trainings: <GraduationIcon />,
  equipe: <UsersIcon />,
  teamTasks: <TaskIcon />,
  staffMgmt: <ContactIcon />,
  organisation: <LayersIcon />,
  processes: <ListIcon />,
  protocols: <DocsIcon />,
  lexicon: <GraduationIcon />,
  share: <LayersIcon />,
  documents: <DocsIcon />,
  library: <DocsIcon />,
  writtenReports: <DocsIcon />,
  reports: <ChartBarIcon />,
  assistant: <SparklesIcon />,
  administration: <SettingsIcon />,
  poisoningAll: <BoltIcon />,
  nutritionAll: <PawIcon />,
};

/** Structure de navigation Cliva : lib/navData.ts, avec les icônes. */
export const NAV_GROUPS: NavGroup[] = NAV_DATA.map((g) => ({ ...g, items: g.items.map((it) => ({ ...it, icon: ICONS[it.key] ?? <DocsIcon /> })) }));
export { navEntryForPath };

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
  if (pathname.startsWith("/exploitations")) return "exploitations";
  for (const g of NAV_GROUPS)
    for (const it of g.items) {
      const paths = [it.path, ...(it.subItems?.map((s) => s.path) ?? [])].filter((p): p is string => !!p && p !== "/");
      if (paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return it.module;
    }
  return null;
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
