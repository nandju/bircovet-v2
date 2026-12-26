"use client";

import AgendaPopups from "@/components/agenda/AgendaPopups";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useNotificationPrefs } from "@/hooks/useNotificationPrefs";
import { notificationCategory, type NotificationPrefs } from "@/lib/notificationPrefs";
import { agendaAlertStart, isAgendaAlert } from "@/lib/agendaAlerts";
import { useRouter } from "@/i18n/navigation";
import { chime, systemNotify } from "@/lib/deviceAlerts";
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

/**
 * Moteur d'alertes côté navigateur : vérifie les règles à l'ouverture puis toutes les 5 minutes,
 * et pousse les nouvelles notifications marquées « push » (notification système + bandeau).
 */
export default function AlertCenter() {
  const { db, run, user, apiMode } = useDemo();
  const router = useRouter();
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


  // Appui sur une alerte de l'appareil : ouvrir le bon écran.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const open = (e: MessageEvent) => {
      const d = e.data as { type?: string; url?: string } | null;
      if (d?.type === "cliva-open" && d.url?.startsWith("/") && !d.url.startsWith("//")) router.push(d.url);
    };
    navigator.serviceWorker.addEventListener("message", open);
    return () => navigator.serviceWorker.removeEventListener("message", open);
  }, [router]);

  useEffect(() => {
    if (!user) return;
    const shown = loadShown();
    // Toute nouvelle notification de la personne, selon SES réglages (types).
    const fresh = db.notifications.filter((n) => visibleTo(n, user) && !isRead(n, user.id) && !shown.has(n.id) && prefsRef.current.types[notificationCategory(n)]);
    // Agenda : prévenir même à l'ouverture (l'événement approche), avec un son pour les imminents.
    const agenda = fresh.filter(isAgendaAlert);
    if (agenda.length) {
      if (agenda.some(agendaAlertStart)) chime();
      if (document.visibilityState === "hidden" || !document.hasFocus()) for (const n of agenda.slice(0, 3)) void systemNotify(n.title, n.body, n.id, n.link, !!agendaAlertStart(n));
      agenda.forEach((n) => shown.add(n.id));
      saveShown(shown);
    }
    const opening = !ready.current || Date.now() - mountedAt.current < 15_000;
    if (opening) {
      if (!ready.current) mountedAt.current = Date.now();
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
      for (const n of top.filter((x) => x.push)) systemNotify(n.title, n.body, n.id, n.link);
    }
    fresh.forEach((n) => shown.add(n.id));
    saveShown(shown);
  }, [db.notifications, user, toast, apiMode]);

  const closePopup = useCallback((id: string) => setPopups((cur) => cur.filter((c) => c.id !== id)), []);
  return (
    <>
      <NotificationPopups items={popups} onClose={closePopup} />
      <AgendaPopups />
    </>
  );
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
