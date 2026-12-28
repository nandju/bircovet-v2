"use client";

import { setMaintenance } from "@/lib/services/healthService";
import type { Settings } from "@/lib/types";
import { pathBlocked, pilotOf } from "@/lib/opening";
import EditorNotices from "@/components/common/EditorNotices";
import PageUseTracker from "@/components/common/PageUseTracker";
import PilotStrip from "@/components/common/PilotStrip";
import Zone from "@/components/common/Zone";
import AccessDenied from "@/components/common/AccessDenied";
import ErrorBoundary from "@/components/common/ErrorBoundary";
import { ALWAYS_ON, disabledModule, setModuleDisabled } from "@/lib/services/healthService";
import AlertCenter from "@/components/common/AlertCenter";
import MiniMarc from "@/components/mini-marc/MiniMarc";
import Watermark from "@/components/print/Watermark";
import WelcomeTour from "@/components/help/WelcomeTour";
import LicenceBanner from "@/components/platform/LicenceBanner";
import { SplashScreen, useDemo } from "@/context/DemoStoreContext";
import { useSidebar } from "@/context/SidebarContext";
import { usePathname, useRouter } from "@/i18n/navigation";
import AppHeader from "@/layout/AppHeader";
import AppSidebar from "@/layout/AppSidebar";
import Backdrop from "@/layout/Backdrop";
import BottomBar from "@/layout/BottomBar";
import { altModuleForPath, figuresForPath, moduleForPath, navEntryForPath, pageHidden } from "@/layout/navigation";
import { MODULE_LABELS } from "@/lib/permissions";
import { cn } from "@/utils";
import React, { Suspense, useEffect, useState } from "react";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();
  const { user, can, db, run } = useDemo();
  const router = useRouter();
  const pathname = usePathname();

  // Protection de navigation côté client (simulation — pas une sécurité réelle).
  useEffect(() => {
    if (!user) {
      const ref=new URLSearchParams(window.location.search).get("ref");
      if(pathname.endsWith("/clients/inscriptions")&&ref&&/^PRE-[a-f0-9]{24}$/.test(ref))sessionStorage.setItem("cliva.intake.return",ref);
      router.replace("/signin");
    }
    // L'éditeur n'a pas d'accès aux écrans d'une clinique : il travaille dans sa console, à part.
    else if (user.roleId === "editeur") router.replace("/signin");
  }, [user, router, pathname]);

  const [seeAnywayPath, setSeeAnyway] = useState<string | null>(null);
  const seeAnyway = seeAnywayPath === pathname;
  if (!user) return <SplashScreen label="Redirection vers la page de connexion…" />;

  const mod = moduleForPath(pathname);
  const alt = altModuleForPath(pathname);
  const fig = figuresForPath(pathname);
  const figuresOk = !fig || can(fig, "figures");
  const allowed = (!mod || can(mod) || (!!alt && can(alt))) && figuresOk && !pageHidden(user.roleId, pathname);
  const off = disabledModule(db, mod);
  // Fonction hors abonnement : retirée du menu ; les données déjà saisies restent consultables.
  const blocked = pathBlocked(pathname);
  const pilot = pilotOf(navEntryForPath(pathname));
  const scope = mod ? MODULE_LABELS[mod] : "Page";
  const maint = db.settings.maintenance;

  return (
    <div className="min-h-screen xl:flex">
      <ErrorBoundary scope="Menu" variant="silent" role={user.roleId}>
        <AppSidebar />
      </ErrorBoundary>
      <Backdrop />
      <div className={cn("min-w-0 flex-1 transition-all duration-300 ease-in-out print:ms-0", isMobileOpen ? "ms-0" : isExpanded || isHovered ? "xl:ms-72.5" : "xl:ms-22.5")}>
        <ErrorBoundary scope="En-tête" variant="silent" role={user.roleId}>
          <AppHeader />
        </ErrorBoundary>
        <main className="cliva-main mx-auto max-w-(--breakpoint-2xl) p-3 pb-24 sm:p-4 sm:pb-24 md:p-6 print:p-0">
          {maint?.active && <MaintenanceBanner m={maint} isDg={user.roleId === "dg"} onEnd={() => run(setMaintenance, { active: false })} />}
          {maint?.active && maint.mode === "fermee" && user.roleId !== "dg" ? (
            <MaintenanceClosed m={maint} />
          ) : !allowed ? (
            <AccessDenied what={mod ? MODULE_LABELS[mod] : undefined} figures={!figuresOk} />
          ) : blocked && !(seeAnyway && !blocked.strict) ? (
            blocked.feature ? <NotInPlan label={blocked.feature.label} description={blocked.feature.description} onView={() => setSeeAnyway(pathname)} /> : <PageClosed onView={blocked.strict ? undefined : () => setSeeAnyway(pathname)} />
          ) : off && user.roleId !== "dg" ? (
            <ModuleOff label={scope} reason={off.reason} />
          ) : (
            <>
              {off && <ModuleOff label={scope} reason={off.reason} compact onEnable={() => run(setModuleDisabled, { module: mod!, disabled: false })} />}
              <ErrorBoundary scope={scope} resetKey={pathname} role={user.roleId} onDisable={user.roleId === "dg" && mod && !ALWAYS_ON.includes(mod) ? () => run(setModuleDisabled, { module: mod, disabled: true, reason: "Écran en erreur, coupé depuis le message d'incident" }) : undefined}>
                <CrashProbe mod={mod} />
                <EditorNotices />
                {pilot && <div className="mb-4 print:hidden"><PilotStrip id={pilot.id} /></div>}
                <Suspense fallback={null}>{children}</Suspense>
              </ErrorBoundary>
            </>
          )}
        </main>
      </div>
      <ErrorBoundary scope="Barre du bas" variant="silent" role={user.roleId}><BottomBar /></ErrorBoundary>
      <ErrorBoundary scope="Assistant" variant="silent" role={user.roleId}>{allowed && user.roleId !== "editeur" && <Zone id="z:assistant-bulle"><MiniMarc /></Zone>}</ErrorBoundary>
      <ErrorBoundary scope="Centre d'alertes" variant="silent" role={user.roleId}>{user.roleId !== "editeur" && <AlertCenter />}</ErrorBoundary>
      <ErrorBoundary scope="Filigrane" variant="silent">
        <Watermark />
      </ErrorBoundary>
      <ErrorBoundary scope="Visite guidée" variant="silent">{user.roleId !== "editeur" && <WelcomeTour />}</ErrorBoundary>
      <ErrorBoundary scope="Pages utilisées" variant="silent">{user.roleId !== "editeur" && <PageUseTracker />}</ErrorBoundary>
      <ErrorBoundary scope="Licence" variant="silent">{user.roleId === "dg" && <LicenceBanner />}</ErrorBoundary>
    </div>
  );
}

/** Module coupé par la direction : message à la place de l'écran (ou bandeau pour le DG, qui garde l'accès). */
function MaintenanceBanner({ m, isDg, onEnd }: { m: NonNullable<Settings["maintenance"]>; isDg: boolean; onEnd: () => void }) {
  return (
    <div role="status" data-testid="maintenance-banner" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-warning-300 bg-warning-50 px-4 py-2.5 text-theme-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">
      <span aria-hidden>🛠️</span>
      <span className="min-w-0 flex-1">
        <strong>Maintenance en cours</strong> — {m.message}{m.until ? ` (jusqu'à ${m.until})` : ""}.{" "}
        {isDg ? (m.mode === "fermee" ? "L'équipe n'a plus accès ; vous seul pouvez travailler." : "L'équipe consulte mais ne peut rien enregistrer ; vous seul pouvez enregistrer.") : "Vous pouvez consulter ; les enregistrements sont suspendus pour l'instant."}
      </span>
      {isDg && <button type="button" onClick={onEnd} className="font-medium underline">Terminer la maintenance</button>}
    </div>
  );
}

function MaintenanceClosed({ m }: { m: NonNullable<Settings["maintenance"]> }) {
  return (
    <div role="status" className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-cliva dark:border-gray-800 dark:bg-white/3">
      <p className="text-3xl" aria-hidden>🛠️</p>
      <h2 className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">Cliva est en maintenance</h2>
      <p className="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">{m.message}{m.until ? `. Retour prévu : ${m.until}` : ""}. Vos données sont conservées ; l&apos;accès revient dès la fin de la maintenance.</p>
    </div>
  );
}

function ModuleOff({ label, reason, compact, onEnable }: { label: string; reason: string; compact?: boolean; onEnable?: () => void }) {
  if (compact)
    return (
      <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-warning-200 bg-warning-50 px-4 py-2.5 text-theme-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">
        <span className="min-w-0 flex-1">« {label} » est coupé pour l&apos;équipe ({reason}). Vous seul y avez accès pour vérifier.</span>
        {onEnable && <button type="button" onClick={onEnable} className="font-medium underline">Rétablir le module</button>}
      </div>
    );
  return (
    <div role="status" className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-cliva dark:border-gray-800 dark:bg-white/3">
      <p className="text-3xl" aria-hidden>⏸️</p>
      <h2 className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">« {label} » est temporairement indisponible</h2>
      <p className="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">{reason}. Les autres modules fonctionnent normalement ; la direction rétablira celui-ci après correction.</p>
    </div>
  );
}

/** Test de la cloison (Santé de l'application → « Simuler une panne ») : fait planter une fois l'écran du module visé. */
function CrashProbe({ mod }: { mod: string | null }) {
  let target: string | null = null;
  try {
    target = sessionStorage.getItem("cliva.crashtest");
  } catch {
    /* rien */
  }
  // Le drapeau est retiré par la cloison qui attrape l'erreur (React retente un rendu avant d'afficher le message).
  if (mod && target === mod) {
    throw new Error(`Panne simulée du module « ${mod} » (test de la cloison)`);
  }
  return null;
}

/** Page fermée par l'éditeur : les données déjà saisies restent consultables, sauf fermeture totale. */
function PageClosed({ onView }: { onView?: () => void }) {
  return (
    <div role="status" data-testid="page-closed" className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-cliva dark:border-gray-800 dark:bg-white/3">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Cette page n&apos;est pas ouverte dans votre clinique</h2>
      <p className="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">Rien n&apos;est effacé. Pour l&apos;ouvrir, contactez l&apos;éditeur de Cliva.</p>
      {onView && <button type="button" onClick={onView} className="mt-4 text-theme-sm font-medium text-brand-600 underline">Consulter mes données déjà enregistrées</button>}
    </div>
  );
}

/** Écran d'une fonction non incluse dans l'abonnement : jamais un mur, les données restent visibles. */
function NotInPlan({ label, description, onView }: { label: string; description: string; onView: () => void }) {
  return (
    <div role="status" className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-cliva dark:border-gray-800 dark:bg-white/3">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">« {label} » n&apos;est pas inclus dans votre abonnement</h2>
      <p className="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">{description} Pour l&apos;activer, contactez l&apos;éditeur de Cliva (Administration › Licence et abonnement).</p>
      <button type="button" onClick={onView} className="mt-4 text-theme-sm font-medium text-brand-600 underline">Consulter mes données déjà enregistrées</button>
    </div>
  );
}
