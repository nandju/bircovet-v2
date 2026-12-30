/**
 * Fin de session à la fermeture de l'application (v133).
 *
 * Le cookie de renouvellement est un cookie de SESSION (il disparaît à la fermeture du navigateur), mais certains
 * navigateurs le restaurent (« reprendre là où j'en étais »). Un marqueur dans sessionStorage, posé à la connexion,
 * complète : il disparaît avec l'onglet. À l'ouverture de l'application :
 *   - marqueur présent  → rechargement (F5) dans le même onglet : on reste connecté ;
 *   - pas de marqueur, mais un autre onglet Cliva est ouvert → il transmet la session (BroadcastChannel) ;
 *   - ni l'un ni l'autre → l'application vient d'être rouverte : déconnexion serveur puis page de connexion.
 * Un battement dans localStorage (toutes les 15 s tant que l'application est ouverte) couvre le cas d'un navigateur
 * qui restaure AUSSI sessionStorage : un battement vieux de plus de 2 minutes, sans autre onglet, veut dire « fermée ».
 * Module sans dépendance vers le client HTTP (api.ts l'utilise).
 */
const MARK = "cliva.session.alive";
const BEAT = "cliva.session.beat";
const PENDING = "cliva.logout.pending";
const CHANNEL = "cliva-session";

export const BEAT_EVERY_MS = 15_000;
export const BEAT_STALE_MS = 120_000;
/** Attente de la réponse d'un autre onglet. */
const SIBLING_WAIT_MS = 350;

const ss = {
  get: (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* stockage de session indisponible */
    }
  },
  del: (k: string) => {
    try {
      sessionStorage.removeItem(k);
    } catch {
      /* rien */
    }
  },
};
const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* stockage indisponible */
    }
  },
  del: (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* rien */
    }
  },
};

/* ---------- Marqueur + battement ---------- */

const beat = () => ls.set(BEAT, String(Date.now()));

/** Connexion réussie (ou session reprise) : cet onglet porte une session ouverte. */
export function markSessionOpen(): void {
  ss.set(MARK, "1");
  beat();
}

/** Déconnexion : plus de session dans cet onglet. */
export function clearSessionMark(): void {
  ss.del(MARK);
  ls.del(BEAT);
}

export const hasSessionMark = (): boolean => ss.get(MARK) === "1";

/** Âge du dernier battement en ms (null = jamais écrit ou stockage indisponible). */
export function beatAge(): number | null {
  const n = Number(ls.get(BEAT));
  return ls.get(BEAT) && Number.isFinite(n) ? Math.max(0, Date.now() - n) : null;
}

/** Battement tant que l'application est ouverte avec une session ; renvoie la fonction d'arrêt. */
export function startHeartbeat(): () => void {
  beat();
  const timer = setInterval(beat, BEAT_EVERY_MS);
  const onVisible = () => {
    if (document.visibilityState === "visible") beat();
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

/* ---------- Déconnexion à terminer (serveur injoignable à l'ouverture) ---------- */

/** Le serveur n'a pas pu fermer la session : le cookie ne doit plus jamais rouvrir l'application sans identifiants. */
export const setLogoutPending = (): void => ls.set(PENDING, "1");
export const isLogoutPending = (): boolean => ls.get(PENDING) === "1";
export const clearLogoutPending = (): void => ls.del(PENDING);

/* ---------- Autres onglets (BroadcastChannel) ---------- */

type Msg =
  | { type: "hello"; id: string }
  | { type: "alive"; to: string; token: string | null }
  | { type: "logout" };

const tabId = Math.random().toString(36).slice(2);
let channel: BroadcastChannel | null = null;
const getChannel = (): BroadcastChannel | null => {
  if (channel) return channel;
  try {
    channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL) : null;
  } catch {
    channel = null;
  }
  return channel;
};

/** Y a-t-il un autre onglet Cliva connecté ? S'il répond, il transmet le jeton d'accès (jamais écrit sur disque). */
export function askSiblings(): Promise<{ token: string | null } | null> {
  const ch = getChannel();
  if (!ch) return Promise.resolve(null);
  return new Promise((resolve) => {
    const done = (v: { token: string | null } | null) => {
      clearTimeout(timer);
      ch.removeEventListener("message", onMsg);
      resolve(v);
    };
    const onMsg = (e: MessageEvent<Msg>) => {
      if (e.data?.type === "alive" && e.data.to === tabId) done({ token: e.data.token });
    };
    const timer = setTimeout(() => done(null), SIBLING_WAIT_MS);
    ch.addEventListener("message", onMsg);
    ch.postMessage({ type: "hello", id: tabId } satisfies Msg);
  });
}

/**
 * Cet onglet est connecté : il répond aux onglets qui s'ouvrent et suit les déconnexions des autres.
 * `getToken` renvoie le jeton d'accès actuel (ou null hors ligne : l'onglet répond quand même « connecté »).
 */
export function listenSiblings(getToken: () => string | null, onLogout: () => void): () => void {
  const ch = getChannel();
  if (!ch) return () => undefined;
  const onMsg = (e: MessageEvent<Msg>) => {
    const m = e.data;
    if (m?.type === "hello" && m.id !== tabId) ch.postMessage({ type: "alive", to: m.id, token: getToken() } satisfies Msg);
    else if (m?.type === "logout") onLogout();
  };
  ch.addEventListener("message", onMsg);
  return () => ch.removeEventListener("message", onMsg);
}

/** Prévient les autres onglets : la session est terminée. */
export function broadcastLogout(): void {
  getChannel()?.postMessage({ type: "logout" } satisfies Msg);
}

/**
 * À l'ouverture de l'application : garder la session (rechargement, ou autre onglet connecté) ou la fermer
 * (l'application vient d'être rouverte).
 */
export async function decideOnOpen(): Promise<{ keep: boolean; token: string | null }> {
  const age = beatAge();
  if (hasSessionMark() && (age === null || age < BEAT_STALE_MS)) return { keep: true, token: null };
  const sibling = await askSiblings();
  if (sibling) {
    markSessionOpen(); // cet onglet porte désormais la session aussi
    return { keep: true, token: sibling.token };
  }
  return { keep: false, token: null };
}
