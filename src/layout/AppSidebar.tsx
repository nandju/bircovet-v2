"use client";

import { FastMenu } from "@/components/prescriptions/FastMenu";
import { disabledModule } from "@/lib/services/healthService";
import { universe } from "@/lib/universe";
import ClivaLogo from "@/components/common/ClivaLogo";
import { useDemo } from "@/context/DemoStoreContext";
import { navBadges } from "./navBadges";
import { SIMPLE_MENU, useDisplayPrefs } from "@/hooks/useDisplayPrefs";
import { Link, usePathname } from "@/i18n/navigation";
import { ActivityIcon, BuildingIcon, CalenderIcon, ChevronDownIcon, ContactIcon, FarmIcon, GroupIcon, HorizontaLDots, SettingsIcon, ShieldIcon, StethoscopeIcon, WalletIcon } from "@/icons";

/** Icône de chaque rubrique du menu. */
const GROUP_ICON: Record<string, React.ReactNode> = { plateforme: <BuildingIcon />, pilotage: <ActivityIcon />, agenda: <CalenderIcon />, clientele: <ContactIcon />, clinique: <StethoscopeIcon />, toutes: <ShieldIcon />, rural: <FarmIcon />, gestion: <WalletIcon />, relation: <GroupIcon />, admin: <SettingsIcon /> };
import { cn } from "@/utils";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSidebar } from "../context/SidebarContext";
import { canDownloadBackup } from "@/lib/backup";
import { NAV_GROUPS, navEntryForPath, type NavItem, type NavSubItem, pageHidden } from "./navigation";
import SidebarWidget from "./SidebarWidget";

const matches = (pathname: string, path: string) => (path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`));

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname();
  const t = useTranslations("sidebar");
  const { can, db, user, apiMode } = useDemo();
  const [{ simple }] = useDisplayPrefs();
  const badges = navBadges(db, user);
  const Badge = (k: string) => (badges[k] ? <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-error-500 px-1.5 text-[11px] leading-5 font-semibold text-white" aria-label={`${badges[k]} à traiter`}>{badges[k]}</span> : null);
  const groupCount = (nav: NavItem) => (nav.subItems ?? []).reduce((n, s) => n + (badges[s.key] ?? 0), 0);
  const [openKey, setOpenKey] = useState<string | null>(null);
  // Rubriques repliables (PILOTAGE, CLIENTS…) : choix gardé sur ce poste ; la rubrique de la page ouverte reste dépliée.
  // À l'ouverture de Cliva, toutes les rubriques sont repliées ; l'utilisateur déplie ce dont il a besoin (choix gardé jusqu'à la fermeture).
  const [folded, setFolded] = useState<Set<string>>(() => {
    try {
      const saved = sessionStorage.getItem("cliva.nav.folded");
      return new Set(saved ? (JSON.parse(saved) as string[]) : ["*"]);
    } catch {
      return new Set(["*"]);
    }
  });
  const toggleGroup = (key: string) =>
    setFolded((cur) => {
      // « * » : tout replié (état d'ouverture) ; on le remplace par la liste des rubriques au premier clic.
      const n = cur.has("*") ? new Set(groups.map((g) => g.key)) : new Set(cur);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      try {
        sessionStorage.setItem("cliva.nav.folded", JSON.stringify([...n]));
      } catch {
        /* stockage indisponible : le choix vaut pour la session */
      }
      return n;
    });
  const showText = isExpanded || isHovered || isMobileOpen;

  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- can() est recréé à chaque rechargement d'état : la mémoïsation manuelle reste la meilleure approximation.
  const groups = useMemo(() => {
    // Sous-entrée avec règle propre (Préférences : tous ; Sauvegardes : DG / Associé autorisé).
    const subAllowed = (s: NavSubItem, it: NavItem) =>
      (s.dgOnly ? user?.roleId === "dg" : s.access === "all" ? true : s.access === "backups" ? canDownloadBackup(user?.roleId, db.settings.permissions) : can(s.module ?? it.module) || (s.key === "payments" && can("finances", "figures")) || (!s.module && !!it.orModule && can(it.orModule)));
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items
        .filter((it) => can(it.module) || (it.orModule && can(it.orModule)) || it.subItems?.some((s) => (s.module && can(s.module)) || (s.access && subAllowed(s, it))))
        .filter((it) => user?.roleId === "dg" || !disabledModule(db, it.module) || it.subItems?.some((s) => s.access === "all"))
        .filter((it) => !simple || SIMPLE_MENU.has(it.key))
        .filter((it) => !it.figures || can(it.module, "figures"))
        .filter((it) => !it.path || it.subItems || !pageHidden(user?.roleId, it.path))
        .map((it) => ({ ...it, subItems: it.subItems?.filter((s) => (!apiMode || !s.demoOnly) && subAllowed(s, it) && (!s.figures || can(s.module ?? it.module, "figures")) && (!simple || SIMPLE_MENU.has(s.key)) && !pageHidden(user?.roleId, s.path)) }))
        .filter((it) => !it.subItems || it.subItems.length > 0),
    })).filter((g) => g.items.length);
  }, [can, simple, db, user, apiMode]);

  /** Sous-élément actif = préfixe le plus long correspondant à l'URL. */
  const activeSub = useMemo(() => {
    let best: string | null = null;
    for (const g of groups) for (const it of g.items) for (const s of it.subItems ?? []) if (matches(pathname, s.path) && (!best || s.path.length > best.length)) best = s.path;
    return best;
    // eslint-disable-next-line react-hooks/preserve-manual-memoization -- groups est recréé à chaque rechargement d'état.
  }, [groups, pathname]);

  // Ouvrir le sous-menu de la route active UNIQUEMENT quand la route change.
  // groups change d'identité à chaque rechargement d'état (can() recréé) —
  // dépendre de lui refermait le sous-menu ouvert à la main toutes les ~10 s.
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  useEffect(() => {
    const parent = groupsRef.current.flatMap((g) => g.items).find((it) => it.subItems?.some((s) => s.path === activeSub));
    setOpenKey(parent?.key ?? null);
  }, [activeSub]);

  const renderItem = (nav: NavItem) => {
    const isOpen = openKey === nav.key;
    const parentActive = nav.subItems?.some((s) => s.path === activeSub);
    if (nav.subItems) {
      return (
        <li key={nav.key}>
          <button
            onClick={() => setOpenKey(isOpen ? null : nav.key)}
            className={cn("group menu-item cursor-pointer", parentActive ? "menu-item-active" : isOpen ? "menu-item-inactive bg-white/6 text-white" : "menu-item-inactive", !showText ? "xl:justify-center" : "xl:justify-start")}
            aria-expanded={isOpen}
            title={!showText ? t(`items.${nav.key}`) : undefined}
          >
            <span className={cn("[&>svg]:size-5.5", parentActive ? "menu-item-icon-active" : "menu-item-icon-inactive")}>{nav.icon}</span>
            {showText && <span className="menu-item-text truncate">{t(`items.${nav.key}`)}</span>}
            {showText && !isOpen && groupCount(nav) > 0 && <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-error-500 px-1.5 text-[11px] leading-5 font-semibold text-white">{groupCount(nav)}</span>}
            {showText && <ChevronDownIcon className={cn(!isOpen && groupCount(nav) > 0 ? "ms-1" : "ms-auto", "size-5 shrink-0 transition-transform duration-200", isOpen && "rotate-180", parentActive && !isOpen ? "text-brand-800" : "")} />}
          </button>
          {showText && isOpen && (
            <ul className="ms-9 mt-1 space-y-0.5 border-s border-white/10 ps-2">
              {nav.subItems.map((s) => (
                <li key={s.key}>
                  <Link href={s.path} className={cn("menu-dropdown-item py-2", activeSub === s.path ? "menu-dropdown-item-active" : "menu-dropdown-item-inactive")}>
                    <span className="flex w-full items-center gap-2">{t(`items.${s.key}`)}{Badge(s.key)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </li>
      );
    }
    const active = nav.label ? pathname === nav.path : nav.path ? matches(pathname, nav.path) && (nav.path === "/" || navEntryForPath(pathname) === nav.path) : false;
    return (
      <li key={nav.key}>
        <Link href={nav.path ?? "/"} className={cn("group menu-item", active ? "menu-item-active" : "menu-item-inactive", !showText && "xl:justify-center")} title={!showText ? (nav.label ?? t(`items.${nav.key}`)) : undefined}>
          <span className={cn("[&>svg]:size-5.5", active ? "menu-item-icon-active" : "menu-item-icon-inactive")}>{nav.icon}</span>
          {showText && <span className="menu-item-text truncate">{nav.label ?? t(`items.${nav.key}`)}</span>}
          {showText && Badge(nav.key)}
        </Link>
      </li>
    );
  };

  return (
    <aside
      className={cn(
        "fixed top-0 start-0 z-999999 flex h-dvh flex-col border-e border-white/5 bg-brand-800 px-4 text-cream-100 transition-all duration-300 ease-in-out xl:z-50 dark:bg-brand-950 print:hidden",
        isExpanded || isMobileOpen || isHovered ? "w-72.5" : "w-22.5",
        isMobileOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full",
        "xl:translate-x-0 xl:rtl:translate-x-0",
      )}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-label="Navigation principale"
    >
      <div className={cn("flex shrink-0 py-6", !showText ? "xl:justify-center" : "justify-start ps-2")}>
        <Link href="/" aria-label="Cliva — Vue d'ensemble">
          <ClivaLogo compact={!showText} />
        </Link>
      </div>
      <div className="no-scrollbar flex flex-1 flex-col overflow-y-auto pb-6 duration-300 ease-linear">
        {showText&&<FastMenu groups={groups} label={key=>groups.flatMap(g=>g.items).find(i=>i.key===key)?.label??t(`items.${key}`)}/>}
        <nav className="mb-6">
          {showText && (
            <div className="mb-3 flex justify-end gap-3 px-3 text-[11px] text-cream-100/45">
              <button type="button" onClick={() => { const all = new Set(groups.map((g) => g.key)); setFolded(all); try { sessionStorage.setItem("cliva.nav.folded", JSON.stringify([...all])); } catch { /* */ } }} className="hover:text-white">Tout replier</button>
              <button type="button" onClick={() => { setFolded(new Set()); try { sessionStorage.setItem("cliva.nav.folded", "[]"); } catch { /* */ } }} className="hover:text-white">Tout déplier</button>
            </div>
          )}
          <div className="flex flex-col gap-4">
            {groups.map((g) => {
              const hasActive = g.items.some((it) => (it.path && matches(pathname, it.path)) || it.subItems?.some((x) => x.path === activeSub));
              const isFolded = showText && (folded.has("*") || folded.has(g.key)) && !hasActive;
              const pending = g.items.reduce((n, it) => n + (badges[it.key] ?? 0) + groupCount(it), 0);
              return (
                <div key={g.key}>
                  {showText ? (
                    <button type="button" onClick={() => toggleGroup(g.key)} aria-expanded={!isFolded} className="group/sec mb-1.5 flex w-full items-center gap-2 rounded-md px-3 py-1 text-theme-xs leading-5 font-medium tracking-wider text-cream-100/45 uppercase hover:text-cream-100/80">
                      <span aria-hidden className="relative flex size-6 shrink-0 items-center justify-center rounded-lg bg-white/5 text-cream-100/70 group-hover/sec:text-cream-100 [&>svg]:size-4">
                        {GROUP_ICON[g.key] ?? null}
                        <span className={cn("absolute -end-0.5 -top-0.5 size-1.5 rounded-full", universe(g.key).dot)} />
                      </span>
                      <span className="truncate">{(g.label ?? t(`groups.${g.key}`))}</span>
                      {isFolded && pending > 0 && <span className="rounded-full bg-error-500 px-1.5 text-[10px] leading-4 font-semibold text-white normal-case">{pending}</span>}
                      <ChevronDownIcon className={cn("ms-auto size-4 shrink-0 opacity-60 transition-transform group-hover/sec:opacity-100", isFolded && "-rotate-90")} />
                    </button>
                  ) : (
                    <h2 className="mb-2 flex justify-center text-cream-100/40 [&>svg]:size-4" title={(g.label ?? t(`groups.${g.key}`))}>{GROUP_ICON[g.key] ?? <HorizontaLDots />}</h2>
                  )}
                  {!isFolded && <ul className="flex flex-col gap-0.5">{g.items.map(renderItem)}</ul>}
                </div>
              );
            })}
          </div>
        </nav>
        {showText ? <SidebarWidget /> : null}
      </div>
    </aside>
  );
};

export default AppSidebar;
