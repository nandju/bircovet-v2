/**
 * Journal des incidents : chaque erreur inattendue (écran qui plante, action qui échoue, erreur au démarrage)
 * est notée ici, À PART de la base de la clinique (un incident ne doit jamais l'abîmer).
 * Le DG peut l'exporter pour le développeur (Administration → Santé de l'application).
 */
import { idbGet, idbSet } from "./idb";

export type IncidentKind = "ecran" | "action" | "demarrage" | "global" | "calcul";

export interface Incident {
  id: string;
  at: string;
  kind: IncidentKind;
  /** Module concerné (pharmacie, finances…) ou zone (en-tête, menu). */
  scope: string;
  route?: string;
  message: string;
  stack?: string;
  /** Service ou composant en cause. */
  where?: string;
  role?: string;
  version: string;
}

const KEY = "cliva.incidents";
const MAX = 200;
export const APP_VERSION = "v105";

let cache: Incident[] | null = null;
const listeners = new Set<(l: Incident[]) => void>();

async function load(): Promise<Incident[]> {
  if (cache) return cache;
  cache = (await idbGet<Incident[]>(KEY)) ?? [];
  return cache;
}

const trim = (s: string | undefined, n: number) => (s && s.length > n ? `${s.slice(0, n)}…` : s);

/** Enregistre un incident sans jamais lever d'erreur elle-même. */
export function reportIncident(input: Omit<Incident, "id" | "at" | "version"> & { error?: unknown }): Incident {
  const err = input.error;
  const inc: Incident = {
    id: `inc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    kind: input.kind,
    scope: input.scope,
    route: input.route ?? (typeof location !== "undefined" ? sessionStorageSafe() ?? location.pathname : undefined),
    message: trim(input.message || (err instanceof Error ? err.message : String(err ?? "Erreur inconnue")), 500) ?? "",
    stack: trim(err instanceof Error ? err.stack : undefined, 2000),
    where: input.where,
    role: input.role,
    version: APP_VERSION,
  };
  try {
    console.error(`[Cliva] incident ${inc.kind} · ${inc.scope}`, err ?? inc.message);
  } catch {
    /* rien */
  }
  void load()
    .then((l) => {
      cache = [inc, ...l].slice(0, MAX);
      listeners.forEach((f) => f(cache!));
      return idbSet(KEY, cache);
    })
    .catch(() => undefined);
  return inc;
}

function sessionStorageSafe(): string | null {
  try {
    return sessionStorage.getItem("cliva.spa.path");
  } catch {
    return null;
  }
}

export async function listIncidents(): Promise<Incident[]> {
  return [...(await load())];
}

export async function clearIncidents(): Promise<void> {
  cache = [];
  listeners.forEach((f) => f([]));
  await idbSet(KEY, []);
}

export function subscribeIncidents(f: (l: Incident[]) => void): () => void {
  listeners.add(f);
  void load().then(f);
  return () => listeners.delete(f);
}

/** Incidents récents d'un même module (pour proposer de le couper s'il plante en boucle). */
export const recentFor = (l: Incident[], scope: string, minutes = 15) => l.filter((i) => i.scope === scope && Date.now() - new Date(i.at).getTime() < minutes * 60000).length;

let globalInstalled = false;
/** Erreurs non rattrapées (hors React) : notées, sans interrompre l'application. */
export function installGlobalHandlers() {
  if (globalInstalled || typeof window === "undefined") return;
  globalInstalled = true;
  window.addEventListener("error", (e) => {
    reportIncident({ kind: "global", scope: "Application", message: e.message, error: e.error });
  });
  window.addEventListener("unhandledrejection", (e) => {
    reportIncident({ kind: "global", scope: "Application", message: "Promesse rejetée non traitée", error: e.reason });
  });
}
