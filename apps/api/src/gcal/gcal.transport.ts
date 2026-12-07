// Appels HTTP vers Google (OAuth + Calendar API v3).
// Isolés derrière le jeton d'injection GCAL_TRANSPORT : les tests e2e le
// remplacent par un enregistreur — aucun appel réel n'est fait en test.
export const GCAL_TRANSPORT = Symbol("GCAL_TRANSPORT");

/** Portée demandée : lecture/écriture des événements uniquement. */
export const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.events";

export interface GcalTokenSet {
  accessToken: string;
  refreshToken: string;
  /** Durée de vie du jeton d'accès en secondes. */
  expiresInSec: number;
  scope: string;
}

export interface GcalTransport {
  /** Échange du code d'autorisation → jetons, puis email du compte (userinfo). */
  exchangeCode(code: string, redirectUri: string, clientId: string, clientSecret: string): Promise<GcalTokenSet & { email: string }>;
  /** Nouveau jeton d'accès depuis le jeton de renouvellement. */
  refreshAccess(refreshToken: string, clientId: string, clientSecret: string): Promise<{ accessToken: string; expiresInSec: number }>;
  /** Révocation du jeton côté Google (déconnexion). */
  revoke(token: string): Promise<void>;
  /** Crée (googleId null) ou met à jour l'événement ; renvoie l'id Google de l'événement. */
  upsertEvent(accessToken: string, calendarId: string, googleId: string | null, body: Record<string, unknown>): Promise<string>;
  /** Supprime l'événement (404 = déjà absent : traité comme un succès). */
  deleteEvent(accessToken: string, calendarId: string, googleId: string): Promise<void>;
}

const TIMEOUT = 15_000;

async function jsonPost(url: string, form: Record<string, string>, headers: Record<string, string> = {}): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(`Google a répondu ${res.status} : ${(data.error_description ?? data.error ?? res.statusText) as string}`);
  return data;
}

/** Le transport réel n'est instancié que si la configuration OAuth existe. */
export const googleTransport: GcalTransport = {
  async exchangeCode(code, redirectUri, clientId, clientSecret) {
    const t = await jsonPost("https://oauth2.googleapis.com/token", {
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
    });
    const accessToken = String(t.access_token ?? "");
    const refreshToken = String(t.refresh_token ?? "");
    if (!accessToken || !refreshToken) throw new Error("Google n'a pas fourni de jeton de renouvellement (prompt=consent requis).");
    const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const info = (await res.json().catch(() => ({}))) as { email?: string };
    return { accessToken, refreshToken, expiresInSec: Number(t.expires_in ?? 3600), scope: String(t.scope ?? GCAL_SCOPE), email: info.email ?? "" };
  },

  async refreshAccess(refreshToken, clientId, clientSecret) {
    const t = await jsonPost("https://oauth2.googleapis.com/token", {
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    });
    const accessToken = String(t.access_token ?? "");
    if (!accessToken) throw new Error("Renouvellement du jeton refusé par Google.");
    return { accessToken, expiresInSec: Number(t.expires_in ?? 3600) };
  },

  async revoke(token) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST", signal: AbortSignal.timeout(TIMEOUT) }).catch(() => {});
  },

  async upsertEvent(accessToken, calendarId, googleId, body) {
    const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
    const res = await fetch(googleId ? `${base}/${encodeURIComponent(googleId)}` : base, {
      method: googleId ? "PUT" : "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      // L'événement n'existe plus côté Google (supprimé à la main) : recréer.
      if (res.status === 404 && googleId) {
        const created = await fetch(base, {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(TIMEOUT),
        });
        const d2 = (await created.json().catch(() => ({}))) as Record<string, unknown>;
        if (!created.ok) throw new Error(`Google Calendar a répondu ${created.status}`);
        return String(d2.id ?? "");
      }
      throw new Error(`Google Calendar a répondu ${res.status} : ${((data.error as { message?: string })?.message ?? res.statusText) as string}`);
    }
    return String(data.id ?? "");
  },

  async deleteEvent(accessToken, calendarId, googleId) {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(googleId)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok && res.status !== 404) throw new Error(`Google Calendar a répondu ${res.status}`);
  },
};
