"use client";

import { useToast } from "@/context/ToastContext";
import { Link } from "@/i18n/navigation";
import { BellIcon, ChevronDownIcon, DownloadIcon } from "@/icons";
import { apiMode } from "@/lib/api";
import { currentPushSubscription, disablePush, enablePush, isStandalone, promptInstall, pushSupported } from "@/lib/pwa";
import { cn } from "@/utils";
import { useEffect, useState } from "react";
import { useInstallState } from "./PwaRegister";

const item = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5";

/** Menu profil : « Installer l'application » et notifications push de CET appareil. */
export default function PwaMenuItems({ onNavigate }: { onNavigate: () => void }) {
  const install = useInstallState();
  const [showIos, setShowIos] = useState(false);
  return (
    <>
      {!install.installed && (install.canPrompt || install.ios) && (
        <li>
          {install.canPrompt ? (
            <button type="button" onClick={() => void promptInstall()} className={item}>
              <DownloadIcon /> Installer l&apos;application
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setShowIos((s) => !s)} className={item} aria-expanded={showIos}>
                <DownloadIcon /> Installer l&apos;application
                <ChevronDownIcon className={cn("ms-auto transition", showIos && "rotate-180")} />
              </button>
              {showIos && <IosInstallSteps />}
            </>
          )}
        </li>
      )}
      {apiMode && <PushToggle onNavigate={onNavigate} />}
    </>
  );
}

/** Safari (iPhone / iPad) n'a pas d'invite : installation manuelle. */
export function IosInstallSteps() {
  return (
    <ol className="ms-9 me-3 mb-2 list-decimal space-y-1 ps-4 text-theme-xs text-gray-600 dark:text-gray-400">
      <li>Ouvrez Cliva dans <strong>Safari</strong>.</li>
      <li>Touchez <strong>Partager</strong> (carré avec une flèche vers le haut).</li>
      <li>Choisissez <strong>Sur l&apos;écran d&apos;accueil</strong>, puis <strong>Ajouter</strong>.</li>
      <li>Ouvrez Cliva depuis l&apos;icône : les notifications push peuvent alors être activées.</li>
    </ol>
  );
}

function PushToggle({ onNavigate }: { onNavigate: () => void }) {
  const toast = useToast();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void currentPushSubscription().then((s) => alive && setOn(!!s && Notification.permission === "granted"));
    return () => {
      alive = false;
    };
  }, []);

  const toggle = async () => {
    setBusy(true);
    try {
      if (on) {
        await disablePush();
        setOn(false);
        toast.show("info", "Notifications push désactivées sur cet appareil.");
      } else {
        const r = await enablePush();
        if (r.ok) {
          setOn(true);
          toast.show("success", "Notifications push activées sur cet appareil.");
        } else toast.show("warning", r.message);
      }
    } catch (e) {
      toast.show("error", e instanceof Error ? e.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  };

  const unsupportedIos = !pushSupported() && !isStandalone();
  return (
    <>
      <li>
        <button type="button" onClick={() => void toggle()} disabled={busy || on === null} className={cn(item, "disabled:opacity-60")}>
          <BellIcon />
          <span className="min-w-0 flex-1">
            {on ? "Désactiver les notifications push" : "Activer les notifications push"}
            <span className="block text-theme-xs text-gray-500 dark:text-gray-400">
              {unsupportedIos ? "Sur iPhone : installez d'abord l'application" : "Sur cet appareil, même Cliva fermée"}
            </span>
          </span>
        </button>
      </li>
      <li>
        <Link href="/profil#notifications" onClick={onNavigate} className={cn(item, "ps-10 text-theme-xs text-gray-500 dark:text-gray-400")}>
          Réglages des notifications (son, volume, types)
        </Link>
      </li>
    </>
  );
}
