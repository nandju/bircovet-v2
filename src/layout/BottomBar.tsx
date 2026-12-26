"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { useSidebar } from "@/context/SidebarContext";
import { Link, usePathname } from "@/i18n/navigation";
import { CalenderIcon, CartIcon, ChartBarIcon, DocsIcon, FarmIcon, GridIcon, ListIcon, PawIcon, PillIcon, ReceiptIcon, StethoscopeIcon, TruckIcon, UsersIcon, WalletIcon } from "@/icons";
import { bottomPaths, type BottomPath } from "@/lib/bottomBar";
import { baseRole } from "@/lib/permissions";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";
import { canOpenPath, navEntryForPath } from "./navigation";

const META: Record<BottomPath, { label: string; icon: React.ReactNode }> = {
  "/": { label: "Accueil", icon: <GridIcon /> },
  "/agenda": { label: "Agenda", icon: <CalenderIcon /> },
  "/consultations": { label: "Consultations", icon: <StethoscopeIcon /> },
  "/patients": { label: "Patients", icon: <PawIcon /> },
  "/clients": { label: "Clients", icon: <UsersIcon /> },
  "/stock/vente": { label: "Vente", icon: <CartIcon /> },
  "/stock": { label: "Pharmacie", icon: <PillIcon /> },
  "/exploitations": { label: "Élevages", icon: <FarmIcon /> },
  "/missions": { label: "Missions", icon: <TruckIcon /> },
  "/facturation": { label: "Factures", icon: <ReceiptIcon /> },
  "/finances/depenses": { label: "Dépenses", icon: <WalletIcon /> },
  "/rapports": { label: "Rapports", icon: <ChartBarIcon /> },
  "/documents": { label: "Documents", icon: <DocsIcon /> },
};

const typing = (el: Element | null) => !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|button|file|range|submit)$/.test((el as HTMLInputElement).type);

/** Barre du bas sur téléphone : les 4 écrans les plus utiles du profil, puis le menu complet. */
export default function BottomBar() {
  const { user, can } = useDemo();
  const { toggleMobileSidebar } = useSidebar();
  const pathname = usePathname();
  const roleId = baseRole(user?.roleId);
  const paths = useMemo(() => bottomPaths(roleId, (p) => canOpenPath(can, p)), [roleId, can]);
  // Clavier ouvert : la barre s'efface pour laisser la place au champ.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const look = () => setTimeout(() => setKeyboard(typing(document.activeElement)), 0);
    document.addEventListener("focusin", look);
    document.addEventListener("focusout", look);
    return () => {
      document.removeEventListener("focusin", look);
      document.removeEventListener("focusout", look);
    };
  }, []);
  const entry = pathname === "/" ? "/" : navEntryForPath(pathname);
  const cls = "relative flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-medium [&>svg]:size-5.5";
  return (
    <nav aria-label="Accès rapide" data-testid="bottom-bar" className={cn("cliva-bottom-bar fixed inset-x-0 bottom-0 z-99 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-gray-800 dark:bg-gray-900 print:hidden", keyboard && "hidden")}>
      <ul className="grid auto-cols-fr grid-flow-col">
        {paths.map((p) => {
          const on = entry === p;
          return (
            <li key={p} className="min-w-0">
              <Link href={p} aria-current={on ? "page" : undefined} className={cn(cls, on ? "font-semibold text-brand-600 dark:text-brand-400" : "text-gray-600 dark:text-gray-400")}>
                {on && <span aria-hidden className="absolute inset-x-1/4 top-0 h-0.75 rounded-b-full bg-brand-500" />}
                {META[p].icon}
                <span className="max-w-full truncate">{META[p].label}</span>
              </Link>
            </li>
          );
        })}
        <li className="min-w-0">
          <button type="button" onClick={toggleMobileSidebar} className={cn(cls, "text-gray-600 dark:text-gray-400")}>
            <ListIcon />
            <span>Menu</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
