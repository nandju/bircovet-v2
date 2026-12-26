"use client";

import AgendaPopups from "@/components/agenda/AgendaPopups";
import { nowIso, useDemo } from "@/context/DemoStoreContext";
import { isRead, visibleTo } from "@/lib/notifications";
import { useRouter } from "@/i18n/navigation";
import { agendaAlertStart, agendaDelta, isAgendaAlert } from "@/lib/agendaAlerts";
import { chime, systemNotify } from "@/lib/deviceAlerts";
import { runAgendaAlerts, runAlertScan } from "@/lib/services/alertsService";
import { useEffect, useRef } from "react";

const SCAN_MS = 5 * 60_000;
const AGENDA_MS = 30_000;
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
  const { db, run, user } = useDemo();
  const router = useRouter();
  const dbRef = useRef(db);
  useEffect(() => {
    dbRef.current = db;
  }, [db]);
  const runRef = useRef(run);
  const ready = useRef(false);
  const mountedAt = useRef(0);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  // Une vérification à l'ouverture puis toutes les 5 minutes (liée à la personne, pas à chaque changement de données).
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const scan = () => runRef.current(runAlertScan, {}, { silent: true });
    const first = setTimeout(scan, 1500);
    const t = setInterval(scan, SCAN_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [userId]);

  // v114 : agenda, toutes les 30 secondes et à chaque retour sur Cliva. On n'enregistre que s'il y a du nouveau.
  const lastTry = useRef({ key: "", at: 0 });
  useEffect(() => {
    if (!userId || user?.roleId === "confrere") return;
    const look = () => {
      const { add, drop } = agendaDelta(dbRef.current, nowIso());
      if (!add.length && !drop.length) return;
      // Un envoi refusé (maintenance, réseau) n'est retenté qu'après 5 minutes.
      const key = [...add.map((x) => x.id), ...drop].join("|");
      if (key === lastTry.current.key && Date.now() - lastTry.current.at < SCAN_MS) return;
      lastTry.current = { key, at: Date.now() };
      runRef.current(runAgendaAlerts, {}, { silent: true });
    };
    const first = setTimeout(look, 2500);
    const t = setInterval(look, AGENDA_MS);
    const back = () => document.visibilityState === "visible" && look();
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [userId, user?.roleId]);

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
    const fresh = db.notifications.filter((n) => n.push && visibleTo(n, user) && !isRead(n, user.id) && !shown.has(n.id));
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
    // Une seule présentation dans Cliva. Garder les notifications système en arrière-plan.
    if(document.visibilityState==="hidden") for (const n of fresh.filter((x) => !isAgendaAlert(x)).slice(0, 3)) void systemNotify(n.title, n.body, n.id, n.link);
    fresh.forEach((n) => shown.add(n.id));
    saveShown(shown);
  }, [db.notifications, user]);

  return <AgendaPopups />;
}
