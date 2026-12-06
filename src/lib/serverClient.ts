/**
 * Côté appareil du serveur d'opérations : adresse du serveur, jeton, appels HTTP, copie locale.
 * Le principe (voir server/src/modules/synchro.ts) : l'appareil exécute l'opération chez lui pour
 * répondre tout de suite, l'envoie au serveur, et le serveur — qui la rejoue sur la copie de référence —
 * a toujours le dernier mot.
 */
import type { DemoDB } from "./types";

export interface ServerConf {
  /** Adresse du serveur, sans / final (ex. https://api.bircovet.ci). */
  url: string;
  clinicId: string;
  /** Jeton de session ; absent = il faut se connecter. */
  token?: string;
  userId?: string;
  userName?: string;
}

/** Opération faite sur cet appareil, pas encore confirmée par le serveur. */
export interface PendingOp {
  opKey: string;
  service: string;
  input: unknown;
  at: string;
  establishmentId: string;
  /** Identifiants créés sur l'appareil : le serveur rejoue avec les mêmes. */
  ids: string[];
  label?: string;
}

export interface StateReply {
  rev: number;
  schemaVersion: number;
  full: boolean;
  data: Partial<DemoDB>;
}

export interface OpReply {
  ok: boolean;
  error?: string;
  message?: string;
  data?: unknown;
  replay?: boolean;
  rev: number;
  changes: Partial<DemoDB>;
}

const CONF_KEY = "cliva.server";
export const SERVER_BASE_KEY = "cliva.server.base";
export const SERVER_PENDING_KEY = "cliva.server.pending";

export function loadServerConf(): ServerConf | null {
  try {
    const c = JSON.parse(localStorage.getItem(CONF_KEY) ?? "null") as ServerConf | null;
    return c && typeof c.url === "string" && c.url ? c : null;
  } catch {
    return null;
  }
}
export function saveServerConf(c: ServerConf | null) {
  try {
    if (c) localStorage.setItem(CONF_KEY, JSON.stringify(c));
    else localStorage.removeItem(CONF_KEY);
  } catch {
    /* stockage indisponible : la session ne survivra pas au rechargement */
  }
}

export const cleanUrl = (u: string) => u.trim().replace(/\/+$/, "");

/** Erreur d'appel : `offline` = serveur injoignable (on réessaiera), sinon refus du serveur. */
export class ServerError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
  get offline() {
    return this.status === 0 || this.status >= 500;
  }
}

export async function serverFetch<T>(conf: Pick<ServerConf, "url" | "token">, path: string, init: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), init.timeoutMs ?? 30_000);
  let res: Response;
  try {
    res = await fetch(`${conf.url}/api/synchro${path}`, {
      method: init.method ?? "GET",
      headers: { ...(init.body !== undefined ? { "content-type": "application/json" } : {}), ...(conf.token ? { authorization: `Bearer ${conf.token}` } : {}) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: ctl.signal,
    });
  } catch {
    throw new ServerError("Serveur injoignable : vérifiez la connexion internet et l'adresse du serveur.", 0);
  } finally {
    clearTimeout(timer);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* réponse sans JSON */
  }
  if (!res.ok) {
    const b = (body ?? {}) as { error?: string; code?: string };
    throw new ServerError(b.error ?? `Le serveur a répondu ${res.status}.`, res.status, b.code);
  }
  return body as T;
}

/** Applique les collections reçues sur la copie de référence locale. */
export function applyChanges(base: DemoDB | null, rep: { full?: boolean; data?: Partial<DemoDB>; changes?: Partial<DemoDB> }): DemoDB {
  const data = (rep.data ?? rep.changes ?? {}) as Partial<DemoDB>;
  if (rep.full || !base) return { ...(data as DemoDB) };
  return { ...base, ...data };
}

export const newOpKey = () => `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
