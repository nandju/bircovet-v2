// Copie LOCALE de l'état pour le travail hors ligne (mode connecté).
//
// Stockage IndexedDB (module idb.ts) — une copie PAR COMPTE, qui survit au
// redémarrage de l'appareil. Deux formes : clair tant que le code PIN n'a
// pas été choisi (première utilisation hors ligne), chiffré AES-GCM ensuite
// (clé dérivée du PIN, jamais stocké — même principe que encryptBackup).
//
// Clés :
//   off.copy.{accountId}  → { v, at, version, enc, salt?, iv?, payload }
//   off.last              → dernier compte connecté sur cet appareil
//   off.pin.{accountId}   → { salt, check } vérificateur de PIN
//   off.conflicts.{accountId} → opérations refusées en attente de décision
import { idbGet, idbSet, idbDelete } from "./idb";
import type { DemoDB } from "./types";

export const OFFLINE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours

export interface OfflineCopy {
  /** Version serveur de l'état enregistré. */
  version: number;
  /** État tel que renvoyé par GET /api/state (déjà filtré par le rôle). */
  data: DemoDB;
  /** Horodatage de la copie. */
  at: number;
}

interface StoredCopy {
  v: number;
  at: number;
  version: number;
  /** false = payload = JSON de l'état ; true = payload = chiffré AES-GCM. */
  enc: boolean;
  salt?: string;
  iv?: string;
  payload: string;
}

export interface LastAccount {
  accountId: string;
  userId: string;
  establishmentId: string | null;
  /** Dernière connexion réussie (réseau + état chargé). */
  at: number;
}

export type CopyStatus =
  | { status: "none" }
  | { status: "plain"; copy: OfflineCopy }
  | { status: "locked"; salt: string };

/* ---------- Crypto (PBKDF2 → AES-GCM, comme backup.ts) ---------- */

const PBKDF2_ITERATIONS = 310_000;
// Par blocs (comme backup.ts) : un seul fromCharCode(...b) sur la copie
// chiffrée (~1 Mo) dépasse la pile d'appels et l'écriture échouait en silence.
export const encodeBytesB64 = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
export const decodeBytesB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64 = encodeBytesB64;
const unb64 = decodeBytesB64;

async function derivePinKey(pin: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    base,
    { name: "AES-GCM", length: 256 },
    true, // exportable une seule fois, vers le stockage de session de l'onglet
    ["encrypt", "decrypt"],
  );
}

/* ---------- Déverrouillage gardé pour la session de l'onglet ---------- */

// sessionStorage : survit à un rechargement de la page, effacé à la fermeture
// de l'application / de l'onglet. On y garde la CLÉ dérivée (jamais le PIN).
const UNLOCK_KEY = "cliva.off.unlock";

async function rememberUnlock(accountId: string, key: CryptoKey, salt: string) {
  try {
    const raw = b64(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
    sessionStorage.setItem(UNLOCK_KEY, JSON.stringify({ accountId, salt, raw }));
  } catch {
    /* stockage de session indisponible : le PIN sera redemandé après un rechargement */
  }
}

/** Reprend le déverrouillage fait plus tôt dans cet onglet (après un rechargement). */
export async function restoreUnlock(accountId: string): Promise<boolean> {
  try {
    const saved = JSON.parse(sessionStorage.getItem(UNLOCK_KEY) ?? "null") as { accountId: string; salt: string; raw: string } | null;
    if (!saved || saved.accountId !== accountId) return false;
    sessionKey = await crypto.subtle.importKey("raw", unb64(saved.raw) as Uint8Array<ArrayBuffer>, "AES-GCM", false, ["encrypt", "decrypt"]);
    sessionSaltB64 = saved.salt;
    return true;
  } catch {
    return false;
  }
}

/* ---------- Vérificateur de PIN ---------- */

const PIN_CHECK_PLAIN = "cliva-pin-ok";
const pinKey = (accountId: string) => `off.pin.${accountId}`;
// Clé CryptoKey dérivée gardée en mémoire pour la session : les écritures
// suivantes de la copie se chiffrent sans redemander le PIN.
let sessionKey: CryptoKey | null = null;
let sessionSaltB64: string | null = null;

export const hasPinVerifier = async (accountId: string) =>
  !!(await idbGet<{ salt: string; check: string }>(pinKey(accountId)));

/** Enregistre le PIN : sel + un petit texte connu chiffré pour vérifier le code. */
export async function setupPin(accountId: string, pin: string): Promise<boolean> {
  try {
    const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
    const key = await derivePinKey(pin, salt);
    const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
    const check = b64(iv) + ":" + b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(PIN_CHECK_PLAIN))));
    const ok = await idbSet(pinKey(accountId), { salt: b64(salt), check });
    if (ok) {
      sessionKey = key;
      sessionSaltB64 = b64(salt);
      await rememberUnlock(accountId, key, sessionSaltB64);
    }
    return ok;
  } catch {
    return false;
  }
}

/** Vérifie le PIN : déchiffre le texte connu ; garde la clé en mémoire si juste. */
export async function verifyPin(accountId: string, pin: string): Promise<boolean> {
  try {
    const rec = await idbGet<{ salt: string; check: string }>(pinKey(accountId));
    if (!rec?.salt || !rec.check) return false;
    const key = await derivePinKey(pin, unb64(rec.salt) as Uint8Array<ArrayBuffer>);
    const [ivB64, ctB64] = rec.check.split(":");
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(ivB64) as Uint8Array<ArrayBuffer> }, key, unb64(ctB64) as Uint8Array<ArrayBuffer>);
    if (new TextDecoder().decode(plain) !== PIN_CHECK_PLAIN) return false;
    sessionKey = key;
    sessionSaltB64 = rec.salt;
    await rememberUnlock(accountId, key, rec.salt);
    return true;
  } catch {
    return false;
  }
}

/** Efface la clé gardée en mémoire (déconnexion). */
export function forgetPinKey(): void {
  sessionKey = null;
  sessionSaltB64 = null;
  try {
    sessionStorage.removeItem(UNLOCK_KEY);
  } catch {
    /* rien */
  }
}

/* ---------- Copie de l'état ---------- */

const copyKey = (accountId: string) => `off.copy.${accountId}`;

// Écritures de la copie mises en file : la dernière demandée est toujours la
// dernière écrite (le chiffrement est asynchrone).
let saveChain: Promise<void> = Promise.resolve();

/** Enregistre la copie du compte (chiffrée si un PIN a été saisi cette session). */
export function saveOfflineCopy(accountId: string, version: number, data: DemoDB): Promise<void> {
  saveChain = saveChain.then(() => writeOfflineCopy(accountId, version, data));
  return saveChain;
}

async function writeOfflineCopy(accountId: string, version: number, data: DemoDB): Promise<void> {
  try {
    if (!(sessionKey && sessionSaltB64)) {
      // Pas de clé cette session : ne JAMAIS remplacer une copie chiffrée
      // existante par du texte en clair (elle reste ouvrable via le PIN,
      // éventuellement un peu datée — 7 jours max de toute façon).
      const prev = await idbGet<StoredCopy>(copyKey(accountId));
      if (prev?.enc) {
        // Rafraîchit seulement l'horodatage : les 7 jours courent depuis
        // la dernière utilisation, pas depuis le dernier chiffrement.
        await idbSet(copyKey(accountId), { ...prev, at: Date.now() });
        return;
      }
    }
    const stored: StoredCopy = { v: 1, at: Date.now(), version, enc: false, payload: "" };
    const json = JSON.stringify(data);
    if (sessionKey && sessionSaltB64) {
      const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, sessionKey, new TextEncoder().encode(json));
      stored.enc = true;
      stored.salt = sessionSaltB64;
      stored.iv = b64(iv);
      stored.payload = b64(new Uint8Array(ct));
    } else {
      stored.payload = json;
    }
    await idbSet(copyKey(accountId), stored);
  } catch {
    /* IndexedDB plein ou indisponible : la copie hors ligne est un confort, jamais bloquant */
  }
}

/** Lit la copie : « locked » si elle est chiffrée (le PIN sera demandé). */
export async function readOfflineCopy(accountId: string): Promise<CopyStatus> {
  try {
    const rec = await idbGet<StoredCopy>(copyKey(accountId));
    if (!rec || typeof rec.payload !== "string" || typeof rec.version !== "number") return { status: "none" };
    if (rec.enc) {
      if (!rec.salt || !rec.iv) return { status: "none" };
      if (!sessionKey) return { status: "locked", salt: rec.salt };
      try {
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(rec.iv) as Uint8Array<ArrayBuffer> }, sessionKey, unb64(rec.payload) as Uint8Array<ArrayBuffer>);
        return { status: "plain", copy: { version: rec.version, at: rec.at, data: JSON.parse(new TextDecoder().decode(plain)) as DemoDB } };
      } catch {
        return { status: "locked", salt: rec.salt };
      }
    }
    return { status: "plain", copy: { version: rec.version, at: rec.at, data: JSON.parse(rec.payload) as DemoDB } };
  } catch {
    return { status: "none" };
  }
}

/* ---------- Dernier compte connecté ---------- */

const LAST_KEY = "off.last";

export async function saveLastAccount(meta: LastAccount): Promise<void> {
  await idbSet(LAST_KEY, meta);
}

/** Dernier compte vu il y a moins de 7 jours (au-delà : déconnexion forcée). */
export async function readLastAccount(): Promise<LastAccount | null> {
  const meta = await idbGet<LastAccount>(LAST_KEY);
  if (!meta?.accountId || typeof meta.at !== "number") return null;
  if (Date.now() - meta.at > OFFLINE_MAX_AGE_MS) return null;
  return meta;
}

/** Oublie le dernier compte si c'est celui-ci (déconnexion volontaire). */
export async function forgetLastAccount(accountId: string): Promise<void> {
  const meta = await idbGet<LastAccount>(LAST_KEY);
  if (meta?.accountId === accountId) await idbDelete(LAST_KEY);
}

/* ---------- Effacement ---------- */

/** Efface copie + PIN + conflits d'un compte (déconnexion volontaire ou forcée). */
export async function clearOfflineData(accountId: string): Promise<void> {
  await Promise.all([idbDelete(copyKey(accountId)), idbDelete(pinKey(accountId)), idbDelete(conflictsKey(accountId))]);
}

/** Déconnexion forcée : efface les copies dont le dernier contact dépasse 7 jours. */
export async function clearStaleOfflineData(accountId: string): Promise<void> {
  const rec = await idbGet<StoredCopy>(copyKey(accountId));
  if (rec && Date.now() - rec.at > OFFLINE_MAX_AGE_MS) await clearOfflineData(accountId);
}

/* ---------- Conflits en attente (sous-étape 4) ---------- */

export interface ConflictItem {
  /** L'opération refusée (rejouable avec une nouvelle opKey). */
  op: { opKey: string; name: string; input: unknown; clientNow: string };
  /** Message du serveur. */
  error: string;
  /** Instantané de la fiche visée côté serveur, si identifiable (input.id). */
  serverEntity?: unknown;
  /** Champs en conflit : valeur serveur vs valeur saisie. */
  fields?: { field: string; mine: unknown; server: unknown }[];
  at: number;
}

const conflictsKey = (accountId: string) => `off.conflicts.${accountId}`;

export async function loadConflicts(accountId: string): Promise<ConflictItem[]> {
  const list = await idbGet<ConflictItem[]>(conflictsKey(accountId));
  return Array.isArray(list) ? list : [];
}

export async function saveConflicts(accountId: string, items: ConflictItem[]): Promise<void> {
  if (items.length === 0) await idbDelete(conflictsKey(accountId));
  else await idbSet(conflictsKey(accountId), items);
}
