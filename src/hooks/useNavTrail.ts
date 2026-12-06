"use client";

/**
 * Fil de navigation : mémorise les fenêtres ouvertes (chemin + titre) pour proposer un vrai « Retour »
 * vers la fenêtre précédente — par exemple de la facture vers la consultation d'où l'on vient.
 * Stocké pour l'onglet en cours (sessionStorage) ; sans stockage, le bouton n'apparaît simplement pas.
 */
import { usePathname } from "@/i18n/navigation";
import { useEffect, useState } from "react";

const KEY = "cliva.nav.trail";
type Entry = { path: string; title: string };

const read = (): Entry[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as Entry[];
  } catch {
    return [];
  }
};
const write = (t: Entry[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(t.slice(-30)));
  } catch {
    /* stockage indisponible */
  }
};

/** Enregistre la page courante et renvoie la page précédente (s'il y en a une). */
export function useNavTrail(title: string): Entry | null {
  const path = usePathname();
  const [prev, setPrev] = useState<Entry | null>(null);
  useEffect(() => {
    const t = read();
    const last = t[t.length - 1];
    if (t.length >= 2 && t[t.length - 2]!.path === path) t.pop();
    else if (last?.path === path) last.title = title;
    else t.push({ path, title });
    // Une même page déjà présente plus haut : on revient à elle (évite les boucles).
    const firstIdx = t.findIndex((e) => e.path === path);
    const trail = firstIdx >= 0 && firstIdx < t.length - 1 ? t.slice(0, firstIdx + 1) : t;
    write(trail);
    setPrev(trail.length >= 2 ? trail[trail.length - 2]! : null);
  }, [path, title]);
  return prev;
}
