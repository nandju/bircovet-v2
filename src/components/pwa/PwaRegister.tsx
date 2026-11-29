"use client";

import { captureInstallPrompt, getInstallState, getServerInstallState, registerServiceWorker, subscribeInstall } from "@/lib/pwa";
import { useEffect, useSyncExternalStore } from "react";

// Dès le chargement du script (avant l'hydratation) : l'invite d'installation
// est émise tôt par le navigateur et serait sinon perdue.
if (typeof window !== "undefined") captureInstallPrompt();

/** Enregistre le service worker (interface hors ligne + push). Ne rend rien. */
export default function PwaRegister() {
  useEffect(() => {
    void registerServiceWorker();
  }, []);
  return null;
}

/** État d'installation partagé (bouton « Installer l'application »). */
export function useInstallState() {
  return useSyncExternalStore(subscribeInstall, getInstallState, getServerInstallState);
}
