"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { isRead, visibleTo } from "@/lib/notifications";
import { runAlertScan } from "@/lib/services/alertsService";
import { useEffect, useRef } from "react";

const SCAN_MS = 5 * 60_000;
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
  const { db, run, user } = useDemo();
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

  useEffect(() => {
    if (!user) return;
    const shown = loadShown();
    const fresh = db.notifications.filter((n) => n.push && visibleTo(n, user) && !isRead(n, user.id) && !shown.has(n.id));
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
    if(document.visibilityState==="hidden") for(const n of fresh.slice(0,3))systemNotify(n.title,n.body,n.id);
    fresh.forEach((n) => shown.add(n.id));
    saveShown(shown);
  }, [db.notifications, user]);

  return null;
}
