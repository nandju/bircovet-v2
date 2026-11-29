/**
 * Application installable (PWA) et notifications push — côté navigateur.
 * - Service worker /sw.js : cache de l'interface seulement (jamais /api).
 * - Installation : invite native (Android, Chrome, Edge sur PC) capturée au
 *   chargement ; sur iPhone/iPad, instructions « Partager → Sur l'écran d'accueil ».
 * - Push : abonnement de CET appareil auprès de l'API (clé VAPID publique
 *   fournie par l'API, jamais de secret dans le navigateur).
 */
import { apiPushPublicKey, apiPushSubscribe, apiPushUnsubscribe } from "./api";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface InstallState {
  /** L'invite native est disponible (Android, Chrome, Edge). */
  canPrompt: boolean;
  /** Déjà ouverte comme application installée. */
  installed: boolean;
  /** iPhone / iPad : installation manuelle via Safari. */
  ios: boolean;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
let captured = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const SERVER_STATE: InstallState = { canPrompt: false, installed: false, ios: false };
let snapshot: InstallState = SERVER_STATE;

export const isIos = () =>
  typeof navigator !== "undefined" && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

function refresh() {
  const next: InstallState = { canPrompt: !!deferred, installed: installed || isStandalone(), ios: isIos() };
  if (next.canPrompt !== snapshot.canPrompt || next.installed !== snapshot.installed || next.ios !== snapshot.ios) {
    snapshot = next;
    emit();
  }
}

/** À appeler une fois, le plus tôt possible (l'invite est émise au chargement). */
export function captureInstallPrompt() {
  if (captured || typeof window === "undefined") return;
  captured = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // on garde l'invite pour le bouton « Installer l'application »
    deferred = e as BeforeInstallPromptEvent;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    refresh();
  });
  refresh();
}

export const subscribeInstall = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
export const getInstallState = () => snapshot;
export const getServerInstallState = () => SERVER_STATE;

/** Ouvre l'invite native ; renvoie true si l'utilisateur a accepté. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  await e.prompt();
  const { outcome } = await e.userChoice;
  deferred = null;
  if (outcome === "accepted") installed = true;
  refresh();
  return outcome === "accepted";
}

/** Enregistre le service worker (en développement : sans cache, push seulement). */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const url = process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev=1";
  try {
    return await navigator.serviceWorker.register(url, { scope: "/" });
  } catch {
    return null; // navigation privée, contexte non sécurisé… : l'application continue
  }
}

/* ---------- Push ---------- */

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Nom lisible de l'appareil (affiché dans la liste des appareils abonnés). */
export function deviceLabel(): string {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navigateur";
  const os = /Android/.test(ua) ? "Android" : isIos() ? "iPhone / iPad" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}

function base64UrlToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export type EnablePushResult = { ok: true } | { ok: false; reason: "unsupported" | "denied" | "not_configured" | "ios_not_installed" | "error"; message: string };

/** Demande l'autorisation, abonne cet appareil et l'enregistre auprès de l'API. */
export async function enablePush(): Promise<EnablePushResult> {
  if (!pushSupported()) {
    if (isIos() && !isStandalone()) return { ok: false, reason: "ios_not_installed", message: "Sur iPhone, installez d'abord Cliva sur l'écran d'accueil (Partager → Sur l'écran d'accueil), puis activez les notifications depuis l'application installée." };
    return { ok: false, reason: "unsupported", message: "Ce navigateur ne prend pas en charge les notifications push." };
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, reason: "denied", message: "Notifications refusées. Autorisez-les dans les réglages du navigateur pour ce site, puis réessayez." };
  try {
    const { publicKey } = await apiPushPublicKey();
    if (!publicKey) return { ok: false, reason: "not_configured", message: "Les notifications push ne sont pas encore configurées sur le serveur." };
    const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await registerServiceWorker());
    if (!reg) return { ok: false, reason: "unsupported", message: "Service worker indisponible sur ce navigateur." };
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    // Clé du serveur changée : l'ancien abonnement n'est plus valable.
    const key = sub?.options.applicationServerKey;
    if (sub && key && btoa(String.fromCharCode(...new Uint8Array(key))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") !== publicKey) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) });
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    await apiPushSubscribe({ endpoint: json.endpoint, keys: json.keys, device: deviceLabel() });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: "error", message: e instanceof Error ? e.message : "Abonnement impossible." };
  }
}

/**
 * Poste partagé (accueil) : l'appareil suit la personne CONNECTÉE.
 * À la connexion, un abonnement déjà présent dans ce navigateur est rattaché
 * au compte courant ; à la déconnexion, il est détaché côté serveur (le
 * navigateur le garde, sans demander à nouveau l'autorisation).
 */
export async function attachPushDevice(): Promise<void> {
  if (!pushSupported() || Notification.permission !== "granted") return;
  const sub = await currentPushSubscription();
  if (!sub) return;
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await apiPushSubscribe({ endpoint: json.endpoint, keys: json.keys, device: deviceLabel() }).catch(() => undefined);
}

export async function detachPushDevice(): Promise<void> {
  const sub = await currentPushSubscription().catch(() => null);
  if (sub) await apiPushUnsubscribe(sub.endpoint).catch(() => undefined);
}

/** Désabonne cet appareil (navigateur + serveur). */
export async function disablePush(): Promise<void> {
  const sub = await currentPushSubscription();
  if (!sub) return;
  try {
    await apiPushUnsubscribe(sub.endpoint);
  } finally {
    await sub.unsubscribe();
  }
}
