/**
 * Activité de la personne (souris, clavier, toucher) — base de la déconnexion après inactivité (v133).
 * Module sans dépendance : utilisé par le client HTTP (en-tête « poste inactif ») et par la surveillance de session.
 * La dernière activité est aussi écrite dans localStorage : plusieurs onglets ouverts partagent la même inactivité
 * (travailler dans un onglet suffit à garder les autres connectés).
 */
const KEY = "cliva.activity";
const WRITE_EVERY_MS = 2_000;
/** Au-delà, une requête est signalée « poste inactif » au serveur (elle ne prolonge pas la session). */
export const IDLE_FLAG_MS = 60_000;

/** Délai d'inactivité réglé par le DG (5 à 60 min ; 15 par défaut) — le serveur applique la même règle. */
export const clampIdleMin = (v?: number): number => (typeof v === "number" && Number.isInteger(v) && v >= 5 && v <= 60 ? v : 15);

let last = Date.now();
let lastWrite = 0;
let paused = false;

const stored = (): number => {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
};

/** Enregistre une activité (maintenant, ou à l'instant donné). */
export function markActivity(at = Date.now()): void {
  last = Math.max(last, at);
  if (at - lastWrite < WRITE_EVERY_MS) return;
  lastWrite = at;
  try {
    localStorage.setItem(KEY, String(at));
  } catch {
    /* stockage indisponible : l'activité reste propre à cet onglet */
  }
}

/** Dernière activité connue (cet onglet ou un autre). */
export const lastActivityAt = (): number => Math.max(last, stored());

/** Millisecondes écoulées depuis la dernière activité. */
export const idleFor = (): number => Math.max(0, Date.now() - lastActivityAt());

/** Avertissement affiché : les mouvements de souris ne comptent plus, seul le bouton « Rester connecté » prolonge. */
export const pauseActivity = (on: boolean): void => {
  paused = on;
};

const EVENTS = ["pointerdown", "pointermove", "mousedown", "keydown", "touchstart", "wheel", "scroll"] as const;

/** Écoute l'activité de la personne ; renvoie la fonction d'arrêt. */
export function startActivityTracking(): () => void {
  const onEvent = () => {
    if (!paused) markActivity();
  };
  for (const e of EVENTS) window.addEventListener(e, onEvent, { passive: true, capture: true });
  markActivity();
  return () => {
    for (const e of EVENTS) window.removeEventListener(e, onEvent, { capture: true });
  };
}
