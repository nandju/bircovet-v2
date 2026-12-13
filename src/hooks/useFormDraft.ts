"use client";

import { useEffect, useRef, useState } from "react";
import { useDemo } from "@/context/DemoStoreContext";

interface Saved<T> {
  at: number;
  value: T;
}

/**
 * Brouillon gardé sur le poste pendant la saisie : si l'on quitte la page (calculateur de ration, fiche du patient…)
 * puis qu'on revient, tout ce qui était écrit est retrouvé. Le brouillon expire au bout de 24 h et s'efface
 * à l'enregistrement (clear).
 */
export function useFormDraft<T>(key: string | null, value: T, apply: (v: T) => void, opts: { enabled?: boolean; isEmpty?: (v: T) => boolean } = {}) {
  const { user } = useDemo();
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const loaded = useRef<string | null>(null);
  // Brouillon PROPRE à l'utilisateur connecté : un poste peut être partagé
  // à l'accueil, personne ne doit reprendre la saisie d'un collègue.
  const storageKey = key ? `cliva.draft.${user?.id ?? "_"}.${key}` : null;

  // Reprise du brouillon à l'arrivée (une fois par clé).
  useEffect(() => {
    if (!storageKey || loaded.current === storageKey) return;
    loaded.current = storageKey;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const d = JSON.parse(raw) as Saved<T>;
      if (Date.now() - d.at > 24 * 3600_000) {
        localStorage.removeItem(storageKey);
        return;
      }
      apply(d.value);
      setRestoredAt(d.at);
    } catch {
      /* brouillon illisible : ignoré */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Sauvegarde à chaque changement (après la reprise).
  useEffect(() => {
    if (!storageKey || loaded.current !== storageKey || opts.enabled === false) return;
    const t = window.setTimeout(() => {
      try {
        if (opts.isEmpty?.(value)) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, JSON.stringify({ at: Date.now(), value }));
      } catch {
        /* stockage plein ou indisponible */
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [storageKey, value, opts.enabled, opts.isEmpty]);

  const clear = () => {
    if (!storageKey) return;
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* rien */
    }
    setRestoredAt(null);
  };
  return { restoredAt, clear };
}
