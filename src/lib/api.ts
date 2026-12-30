/**
 * Client HTTP du mode connecté (API NestJS).
 * - Activé uniquement si NEXT_PUBLIC_API_URL est définie (sinon : démo localStorage).
 * - Le jeton d'accès est gardé EN MÉMOIRE uniquement (jamais localStorage) ;
 *   le jeton de renouvellement vit dans un cookie httpOnly géré par l'API.
 * - Sur une réponse 401 : renouvellement via /auth/refresh puis UNE SEULE
 *   nouvelle tentative.
 */
import { IDLE_FLAG_MS, idleFor } from "./activity";
import type { BackupEnvelope } from "./backup";
import type { NotificationPrefs } from "./notificationPrefs";
import { clearLogoutPending, isLogoutPending, setLogoutPending } from "./sessionGuard";
import type { DemoDB, User } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
/** true = mode connecté (API) ; false = mode démo localStorage actuel. */
export const apiMode = API_URL.length > 0;

/* ---------- Jeton d'accès (mémoire seulement) ---------- */
let accessToken: string | null = null;
export const clearAccessToken = () => {
  accessToken = null;
};
/** Jeton d'accès actuel (transmis à un autre onglet qui s'ouvre — jamais écrit sur disque). */
export const getAccessToken = () => accessToken;
/** Jeton reçu d'un autre onglet connecté. */
export const adoptAccessToken = (t: string | null) => {
  accessToken = t;
};

/** v133 : poste sans activité depuis plus d'une minute → le serveur contrôle la session mais ne la prolonge pas. */
const idleHeader = (): Record<string, string> => (idleFor() > IDLE_FLAG_MS ? { "X-Cliva-Idle": "1" } : {});

/** Un seul onglet renouvelle à la fois (le cookie est tourné à chaque renouvellement). */
const withRefreshLock = <T>(fn: () => Promise<T>): Promise<T> =>
  typeof navigator !== "undefined" && navigator.locks ? (navigator.locks.request("cliva-refresh", fn) as unknown as Promise<T>) : fn();

/**
 * Ferme la session côté serveur (cookie, ou jeton d'accès à défaut). Serveur injoignable : la fermeture reste « à
 * terminer » — tant qu'elle n'a pas abouti, le cookie ne rouvre jamais l'application sans identifiants.
 */
export async function endServerSession(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include", headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} });
    if (res.status >= 500) throw new Error("serveur");
    clearLogoutPending();
    return true;
  } catch {
    setLogoutPending();
    return false;
  }
}

/* ---------- Renouvellement (une seule requête à la fois) ---------- */
let refreshing: Promise<boolean> | null = null;

/** Tente de renouveler le jeton d'accès via le cookie httpOnly. */
export function apiRefresh(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      // Fermeture de l'application constatée mais pas encore transmise au serveur : on la termine, aucun renouvellement.
      if (isLogoutPending()) {
        await endServerSession();
        return false;
      }
      return await withRefreshLock(async () => {
        const res = await fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include", headers: idleHeader() });
        if (!res.ok) return false;
        const body = (await res.json()) as { accessToken?: string };
        accessToken = body.accessToken ?? null;
        return !!accessToken;
      });
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Erreur réseau (serveur injoignable) — à distinguer d'un refus métier. */
export class ApiNetworkError extends Error {}
/** Réponse HTTP non-2xx (refus, validation, droits…). */
export class ApiHttpError extends Error {
  /** Corps JSON de la réponse, si lisible (ex. {error:{code,message}} de l'assistant). */
  readonly body?: { error?: { code?: string; message?: string }; message?: string | string[] } | null;
  constructor(
    readonly status: number,
    message: string,
    body?: ApiHttpError["body"],
  ) {
    super(message);
    this.body = body ?? null;
  }
}

/** Serveur momentanément injoignable : coupure réseau OU 503 (base Neon indisponible). */
export const isUnavailableError = (e: unknown): boolean =>
  e instanceof ApiNetworkError || (e instanceof ApiHttpError && e.status === 503);

/** fetch authentifié : cookie inclus, jeton en mémoire, retry unique après 401. */
export async function apiFetch<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        // FormData : le navigateur pose lui-même le Content-Type multipart (boundary).
        ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...idleHeader(),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiNetworkError("Serveur injoignable");
  }
  if (res.status === 401 && retry) {
    // Jeton expiré : on le renouvelle puis on réessaie UNE fois.
    if (await apiRefresh()) return apiFetch<T>(path, init, false);
  }
  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    let body: ApiHttpError["body"] = null;
    try {
      body = (await res.json()) as ApiHttpError["body"];
      const m = body?.error?.message ?? body?.message;
      message = Array.isArray(m) ? m.join(" · ") : (m ?? message);
    } catch {
      /* corps non JSON : message par défaut */
    }
    throw new ApiHttpError(res.status, message, body);
  }
  return (await res.json()) as T;
}

/* ---------- Appels typés ---------- */

export interface ApiAccount {
  id: string;
  clinicId: string;
  userId: string;
  email: string;
  roleId: string;
  active: boolean;
  mustChangePassword: boolean;
}

export async function apiLogin(
  email: string,
  password: string,
  code?: string,
): Promise<{ ok: true; mustChangePassword: boolean; mustEnableTwoFactor?: boolean } | { ok: false; error: string; network?: boolean; twoFactor?: boolean }> {
  try {
    const body = await apiFetch<{ accessToken?: string; mustChangePassword: boolean; twoFactorRequired?: boolean; mustEnableTwoFactor?: boolean }>(
      "/auth/login",
      { method: "POST", body: JSON.stringify({ email, password, ...(code ? { code } : {}) }) },
      false, // pas de refresh automatique sur un échec de connexion
    );
    // Mot de passe correct, double authentification active : le code à 6 chiffres est demandé (aucun jeton émis).
    if (body.twoFactorRequired || !body.accessToken) return { ok: false, twoFactor: true, error: "Saisissez le code de votre application d'authentification (ou un code de secours)." };
    accessToken = body.accessToken;
    clearLogoutPending();
    return { ok: true, mustChangePassword: body.mustChangePassword, mustEnableTwoFactor: body.mustEnableTwoFactor };
  } catch (e) {
    if (e instanceof ApiNetworkError) return { ok: false, error: "Serveur injoignable. Vérifiez que l'API est démarrée.", network: true };
    return { ok: false, error: e instanceof Error ? e.message : "Connexion impossible." };
  }
}

/* ---------- Double authentification (facultative) et journal des connexions ---------- */

export interface TwoFactorStatus {
  configured: boolean;
  enabled: boolean;
  enabledAt: string | null;
  backupCodes: number;
  /** Règle du DG : mustEnable = date atteinte et pas encore activée ; from = date de début si le rôle est concerné. */
  policy: { mustEnable: boolean; from?: string };
}
export const apiTwoFactorStatus = () => apiFetch<TwoFactorStatus>("/auth/2fa");
export const apiTwoFactorSetup = () => apiFetch<{ secret: string; otpauthUrl: string; qr: string }>("/auth/2fa/setup", { method: "POST" });
export const apiTwoFactorEnable = (code: string) => apiFetch<{ ok: true }>("/auth/2fa/enable", { method: "POST", body: JSON.stringify({ code }) });
export const apiTwoFactorDisable = (password: string, code: string) => apiFetch<{ ok: true }>("/auth/2fa/disable", { method: "POST", body: JSON.stringify({ password, code }) });
export const apiTwoFactorMembers = () => apiFetch<{ userId: string; enabled: boolean }[]>("/accounts/two-factor");
export const apiTwoFactorReset = (userId: string) => apiFetch<{ ok: true }>(`/accounts/${encodeURIComponent(userId)}/reset-2fa`, { method: "POST" });

export interface LoginEventRow {
  id: string;
  at: string;
  email: string;
  userId: string | null;
  kind: string;
  result: string;
  ip: string | null;
  device: string | null;
  detail: string | null;
}
export const apiLoginEvents = (q: { from?: string; to?: string; email?: string; kind?: string; result?: string; page?: number }) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  return apiFetch<{ total: number; page: number; pageSize: number; events: LoginEventRow[] }>(`/security/login-events?${p.toString()}`);
};

/** Mot de passe oublié : réponse identique que l'adresse existe ou non (aucune fuite d'existence de compte). */
export const apiForgotPassword = (email: string) =>
  apiFetch<{ message: string }>("/auth/forgot", { method: "POST", body: JSON.stringify({ email }) }, false);
export const apiResetWithCode = (email: string, code: string, nouveauMotDePasse: string) =>
  apiFetch<{ message: string; codesSecoursRestants: number | null }>("/auth/reset-with-code", { method: "POST", body: JSON.stringify({ email, code, nouveauMotDePasse }) }, false);
/** DG : code à usage unique (30 min) pour un membre de l'équipe. Le code n'est affiché qu'une fois. */
export const apiCreateResetCode = (userId: string) =>
  apiFetch<{ code: string; expiresAt: string }>(`/accounts/${encodeURIComponent(userId)}/reset-code`, { method: "POST" });
/** Codes de secours personnels (régénérés à la demande, affichés une seule fois). */
export const apiCreateBackupCodes = () => apiFetch<{ codes: string[] }>("/auth/backup-codes", { method: "POST" });
export const apiBackupCodesLeft = () => apiFetch<{ remaining: number }>("/auth/backup-codes");

export async function apiLogout(): Promise<void> {
  await endServerSession(); // échec réseau : fermeture « à terminer » (voir endServerSession)
  accessToken = null;
}

export const apiMe = () => apiFetch<ApiAccount>("/auth/me");
export const apiGetState = () => apiFetch<{ version: number; data: DemoDB }>("/state");
export const apiGetVersion = () => apiFetch<{ version: number }>("/state/version");
export const apiChangePassword = (oldPassword: string, newPassword: string) =>
  apiFetch<{ ok: boolean }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ oldPassword, newPassword }),
  });

/* ---------- Gestion des accès (DG) ---------- */

/** Mêmes champs que l'input de l'opération « admin.utilisateur.creer ». */
export type AccountUserInput = Pick<User, "name" | "email" | "roleId" | "establishmentId" | "title" | "phone">;

export interface CreateAccountResponse {
  ok: boolean;
  userId?: string;
  version?: number;
  error?: string;
}

/** Crée l'utilisateur ET son accès en une transaction côté serveur. */
export const apiCreateAccount = (user: AccountUserInput, email: string, temporaryPassword: string) =>
  apiFetch<CreateAccountResponse>("/accounts", {
    method: "POST",
    body: JSON.stringify({ user, email, temporaryPassword }),
  });

/** Nouveau mot de passe temporaire + sessions du compte révoquées. */
export const apiResetPassword = (userId: string, temporaryPassword: string) =>
  apiFetch<{ ok: boolean }>(`/accounts/${encodeURIComponent(userId)}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ temporaryPassword }),
  });

/* ---------- Envoi des opérations ---------- */

export interface PendingOp {
  opKey: string;
  name: string;
  input: unknown;
  clientNow: string;
}

export interface OpResponse {
  ok: boolean;
  version?: number;
  message?: string;
  data?: unknown;
  error?: string;
  replayed?: boolean;
  /** Refus pour cause de donnée modifiée entre-temps (op hors ligne). */
  conflict?: {
    fields: { field: string; mine: unknown; server: unknown }[];
    entity?: unknown;
    collection?: string;
  };
}

export const apiPostOp = (op: PendingOp) =>
  apiFetch<OpResponse>("/ops", { method: "POST", body: JSON.stringify(op) });

/* ---------- Sauvegardes ---------- */

export interface BackupHistoryEntry {
  id: string;
  createdAt: string;
  kind: "telechargement" | "automatique" | "restauration";
  userName: string;
  device: string | null;
  encrypted: boolean;
  version: number | null;
}

/** Enveloppe complète de la clinique (DG) ou filtrée (Associé autorisé) ; journalisée côté serveur. */
export const apiGetBackup = (opts: { kind?: "telechargement" | "automatique"; device?: string; encrypted?: boolean } = {}) => {
  const q = new URLSearchParams({ kind: opts.kind ?? "telechargement", encrypted: opts.encrypted ? "1" : "0", ...(opts.device ? { device: opts.device } : {}) });
  return apiFetch<BackupEnvelope>(`/backup/export?${q}`);
};
export const apiRestoreBackup = (backup: BackupEnvelope, confirmClinicName: string, device?: string) =>
  apiFetch<{ ok: true; version: number; fromSchema: number; restoredFrom: string }>("/backup/restore", {
    method: "POST",
    body: JSON.stringify({ backup, confirmClinicName, device }),
  });
export const apiBackupHistory = () => apiFetch<BackupHistoryEntry[]>("/backup/history");

/* ---------- Santé du système (DG) ---------- */

export interface SystemHealth {
  api: { status: "ok"; version: string; uptimeSec: number; schemaVersion: number };
  database: { status: "ok" | "error"; latencyMs: number };
  /** Nombre d'opérations du jour (UTC) ; null si la base est injoignable. */
  operationsToday: number | null;
  backups: {
    /** Dernière sauvegarde quotidienne écrite dans le dossier d'un appareil. */
    lastAutomatic: { createdAt: string; device: string | null; userName: string; version: number | null } | null;
    /** Dernière copie serveur (clinic_snapshots : quotidienne, avant migration/restauration). */
    lastServerCopy: { createdAt: string; version: number; reason: string | null } | null;
  };
}

export const apiGetSystemHealth = () => apiFetch<SystemHealth>("/health/system");

/* ---------- Mini Marc (assistant IA) ---------- */

export interface AssistantChatResponse {
  reply: { type: string; text: string };
  action: { key: string; label: string; path: string } | null;
  /** Outil de lecture demandé par le modèle (type « donnees ») : exécuté dans le navigateur avec les droits de la personne. */
  tool?: { key: string; args: Record<string, unknown> } | null;
}

/** Chat + rédaction — le contexte clinique est construit côté serveur (droits du rôle). */
export const apiAssistantChat = (messages: { role: "user" | "assistant"; text: string }[]) =>
  apiFetch<AssistantChatResponse>("/assistant", { method: "POST", body: JSON.stringify({ messages }) });

/** Transcription audio — fichier envoyé en multipart, traité en mémoire côté API. */
export const apiAssistantTranscribe = (blob: Blob, filename: string) => {
  const form = new FormData();
  form.append("audio", blob, filename);
  return apiFetch<{ text: string }>("/assistant/transcribe", { method: "POST", body: form });
};

/* ---------- Notifications push et réglages ---------- */

export interface PushDevice {
  id: string;
  device: string | null;
  createdAt: string;
  endpointHint: string;
}

export const apiPushPublicKey = () => apiFetch<{ publicKey: string | null }>("/push/public-key");
export const apiPushSubscriptions = () => apiFetch<PushDevice[]>("/push/subscriptions");
export const apiPushSubscribe = (sub: { endpoint: string; keys: { p256dh: string; auth: string }; device?: string }) =>
  apiFetch<{ ok: true }>("/push/subscribe", { method: "POST", body: JSON.stringify(sub) });
export const apiPushUnsubscribe = (endpoint: string) =>
  apiFetch<{ ok: true; removed: number }>("/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint }) });
export const apiPushTest = () =>
  apiFetch<{ sent: number; failed: number; removed: number; devices: number }>("/push/test", { method: "POST" });
export const apiGetNotificationPrefs = () => apiFetch<NotificationPrefs>("/notifications/prefs");
export const apiSetNotificationPrefs = (prefs: NotificationPrefs) =>
  apiFetch<NotificationPrefs>("/notifications/prefs", { method: "PUT", body: JSON.stringify(prefs) });

/* ---------- Google Agenda ---------- */

export interface GcalStatusEvent {
  ref: string;
  title: string;
  status: "pending" | "synced" | "failed" | string;
  updatedAt: string;
  lastError: string | null;
}

export interface GcalStatus {
  /** false = OAuth non configuré sur le serveur (la page affiche « non configuré »). */
  configured: boolean;
  connected: boolean;
  account?: string;
  calendar?: string;
  connectedAt?: string;
  /** Jeton du lien iCal privé (null = aucun) ; l'URL = <origine>/api/gcal/ical/<jeton>. */
  icalToken: string | null;
  events: GcalStatusEvent[];
}

export const apiGcalConnect = () => apiFetch<{ configured: boolean; url?: string }>("/gcal/connect");
export const apiGcalStatus = () => apiFetch<GcalStatus>("/gcal/status");
export const apiGcalRetry = () => apiFetch<{ ok: true }>("/gcal/retry", { method: "POST" });
export const apiGcalCreateIcalToken = () => apiFetch<{ token: string }>("/gcal/ical-token", { method: "POST" });
export const apiGcalRevokeIcalToken = () => apiFetch<{ ok: true }>("/gcal/ical-token", { method: "DELETE" });


