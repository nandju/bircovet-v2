"use client";

import { apiGetNotificationPrefs, apiMode, apiSetNotificationPrefs } from "@/lib/api";
import { DEFAULT_NOTIFICATION_PREFS, normalizePrefs, type NotificationPrefs } from "@/lib/notificationPrefs";
import { useCallback, useEffect, useState } from "react";

const EVT = "cliva-notif-prefs";
const localKey = (userId: string) => `cliva.notifPrefs.${userId}`;

// Réglages partagés entre composants (fenêtre de notification, page de réglages).
let current: { userId: string; prefs: NotificationPrefs } | null = null;
let loading: { userId: string; promise: Promise<void> } | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function publish(userId: string, prefs: NotificationPrefs) {
  current = { userId, prefs };
  window.dispatchEvent(new Event(EVT));
}

function load(userId: string): Promise<void> {
  if (loading?.userId === userId) return loading.promise;
  const promise = (async () => {
    let raw: unknown = null;
    if (apiMode) {
      try {
        raw = await apiGetNotificationPrefs();
      } catch {
        raw = null; // hors ligne : réglages par défaut, l'application continue
      }
    } else {
      try {
        raw = JSON.parse(localStorage.getItem(localKey(userId)) ?? "null");
      } catch {
        raw = null;
      }
    }
    publish(userId, normalizePrefs(raw));
  })();
  loading = { userId, promise };
  return promise;
}

/**
 * Réglages de notification de la personne connectée : son, volume, types.
 * Mode connecté : enregistrés sur son compte (suivent tous ses appareils) ;
 * démonstration : dans ce navigateur, par profil.
 */
export function useNotificationPrefs(userId?: string): [NotificationPrefs, (p: NotificationPrefs) => Promise<void>] {
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  useEffect(() => {
    if (!userId) return;
    const sync = () => {
      if (current?.userId === userId) setPrefs(current.prefs);
    };
    sync();
    window.addEventListener(EVT, sync);
    if (current?.userId !== userId) void load(userId);
    return () => window.removeEventListener(EVT, sync);
  }, [userId]);

  const save = useCallback(async (p: NotificationPrefs) => {
    if (!userId) return;
    const next = normalizePrefs(p);
    publish(userId, next);
    if (apiMode) {
      // Regroupe les changements rapprochés (curseur de volume) en un seul envoi.
      clearTimeout(saveTimer);
      await new Promise<void>((resolve, reject) => {
        saveTimer = setTimeout(() => apiSetNotificationPrefs(next).then(() => resolve(), reject), 500);
      });
    } else {
      try {
        localStorage.setItem(localKey(userId), JSON.stringify(next));
      } catch {
        /* stockage indisponible : réglage gardé pour la session */
      }
    }
  }, [userId]);

  return [prefs, save];
}
