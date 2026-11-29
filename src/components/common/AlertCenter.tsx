"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useNotificationPrefs } from "@/hooks/useNotificationPrefs";
import { notificationCategory, type NotificationPrefs } from "@/lib/notificationPrefs";
import { isRead, visibleTo } from "@/lib/notifications";
import { attachPushDevice } from "@/lib/pwa";
import { runAlertScan } from "@/lib/services/alertsService";
import type { AppNotification } from "@/lib/types";
import { useCallback, useEffect, useRef, useState } from "react";
import NotificationPopups from "./NotificationPopups";

const SCAN_MS = 5 * 60_000;
const SOUND_URL = "/sounds/notification.wav";
const SHOWN_KEY = "cliva.push.shown";

function loadShown(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SHOWN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function saveShown(s: Set<string>) {
  try {
    localStorage.setItem(SHOWN_KEY, JSON.stringify([...s].slice(-300)));
  } catch {
    /* stockage indisponible */
  }
}

export const pushSupported = () => typeof window !== "undefined" && "Notification" in window;

/** Affiche une notification système si le navigateur l'autorise (sinon rien). */
export function systemNotify(title: string, body: string, tag?: string) {
  try {
    if (pushSupported() && Notification.permission === "granted") {
      new Notification(title, { body, tag, icon: "/favicon.ico" });
      return true;
    }
  } catch {
    /* navigateur sans prise en charge */
  }
  return false;
}

/**
 * Moteur d'alertes côté navigateur : vérifie les règles à l'ouverture puis toutes les 5 minutes,
 * et pousse les nouvelles notifications marquées « push » (notification système + bandeau).
 */
export default function AlertCenter() {
  const { db, run, user, apiMode } = useDemo();
  const toast = useToast();
  const [prefs] = useNotificationPrefs(user?.id);
  const prefsRef = useRef(prefs);
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  const [popups, setPopups] = useState<AppNotification[]>([]);
  const runRef = useRef(run);
  const ready = useRef(false);
  const mountedAt = useRef(0);
  const summary = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendingRef = useRef(0);
  useEffect(() => () => clearTimeout(summary.current), []);
  useEffect(() => {
    pendingRef.current = user ? db.notifications.filter((n) => n.push && visibleTo(n, user) && !isRead(n, user.id)).length : 0;
  }, [db.notifications, user]);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  // Dépendance sur user?.id (primitive) : l'objet user change d'identité à
  // chaque rechargement d'état — sans ça, chaque reload relançait le scan
  // à +1,5 s, ce qui produisait une nouvelle opération, une nouvelle version,
  // un nouveau reload… (boucle ~12 s mesurée : 332 ops/heure).
  const userId = user?.id;
  // Poste partagé : un abonnement push déjà présent est rattaché à la personne connectée.
  useEffect(() => {
    if (userId && apiMode) void attachPushDevice();
  }, [userId, apiMode]);
  useEffect(() => {
    // En mode connecté, le scan d'alertes tourne côté SERVEUR (tâche planifiée
    // de l'API — un seul endroit, écriture seulement s'il y a du nouveau) :
    // les navigateurs n'exécutent plus du tout cette opération.
    if (!userId || apiMode) return;
    const scan = () => runRef.current(runAlertScan, {}, { silent: true, auto: true });
    const first = setTimeout(scan, 1500);
    const t = setInterval(scan, SCAN_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [userId, apiMode]);

  useEffect(() => {
    if (!user) return;
    const shown = loadShown();
    // Toute nouvelle notification de la personne, selon SES réglages (types).
    const fresh = db.notifications.filter((n) => visibleTo(n, user) && !isRead(n, user.id) && !shown.has(n.id) && prefsRef.current.types[notificationCategory(n)]);
    const opening = !ready.current || Date.now() - mountedAt.current < 15_000;
    if (opening) {
      // À l'ouverture : pas de rafale, un seul résumé après la vérification initiale.
      if (!ready.current) {
        mountedAt.current = Date.now();
        summary.current = setTimeout(() => {
          const n = pendingRef.current;
          if (n) toast.show("info", `${n} alerte(s) non lue(s) — voir la cloche.`);
        }, 3000);
      }
      ready.current = true;
      fresh.forEach((n) => shown.add(n.id));
      saveShown(shown);
      return;
    }
    if (!fresh.length) return;
    const top = fresh.slice(0, 3);
    if (document.visibilityState === "visible") {
      // Fenêtre en haut à droite + son court (réglages de la personne).
      setPopups((cur) => [...top, ...cur.filter((c) => !top.some((t) => t.id === c.id))].slice(0, 3));
      playNotificationSound(prefsRef.current);
      if (fresh.length > 3) toast.show("info", `+ ${fresh.length - 3} autre(s) notification(s) — voir la cloche.`);
    } else if (!apiMode) {
      // Démonstration, onglet en arrière-plan : notification système du navigateur
      // (en mode connecté, le push du serveur s'en charge, application fermée comprise).
      for (const n of top.filter((x) => x.push)) systemNotify(n.title, n.body, n.id);
    }
    fresh.forEach((n) => shown.add(n.id));
    saveShown(shown);
  }, [db.notifications, user, toast, apiMode]);

  const closePopup = useCallback((id: string) => setPopups((cur) => cur.filter((c) => c.id !== id)), []);
  return <NotificationPopups items={popups} onClose={closePopup} />;
}

/** Son court à l'arrivée d'une notification (désactivable, volume réglable). */
export function playNotificationSound(prefs: Pick<NotificationPrefs, "sound" | "volume">) {
  if (!prefs.sound || prefs.volume <= 0) return;
  try {
    const audio = new Audio(SOUND_URL);
    audio.volume = prefs.volume;
    void audio.play().catch(() => {
      /* lecture bloquée tant que la personne n'a pas interagi avec la page */
    });
  } catch {
    /* audio indisponible */
  }
}
