/** Alertes affichées par l'appareil lui-même (Windows, Android, Mac, iPhone installé), et petit son de rappel. */

export const pushSupported = () => typeof window !== "undefined" && "Notification" in window;
export type PushState = "autorise" | "a_demander" | "bloque" | "iphone" | "absent";

export function pushState(): PushState {
  if (!pushSupported()) return typeof navigator !== "undefined" && /iPhone|iPad/.test(navigator.userAgent) ? "iphone" : "absent";
  return Notification.permission === "granted" ? "autorise" : Notification.permission === "denied" ? "bloque" : "a_demander";
}

export async function askPush(): Promise<PushState> {
  try {
    if (pushSupported()) await Notification.requestPermission();
  } catch {
    /* demande refusée par le navigateur */
  }
  return pushState();
}

/**
 * Affiche une alerte de l'appareil si elle est autorisée. Passe par le service worker quand il est là :
 * sur Android, c'est le seul moyen qui marche (« new Notification » y est interdit).
 */
export async function systemNotify(title: string, body: string, tag?: string, url?: string, keep = false): Promise<boolean> {
  try {
    if (pushState() !== "autorise") return false;
    const options: NotificationOptions = { body, tag, icon: "/icons/cliva-192.png", requireInteraction: keep, data: { url } };
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
    if (reg?.active) {
      await reg.showNotification(title, options);
      return true;
    }
    const n = new Notification(title, options);
    n.onclick = () => window.focus();
    return true;
  } catch {
    return false;
  }
}

const SOUND = "cliva.alerts.sound";
export const soundOn = () => {
  try {
    return localStorage.getItem(SOUND) !== "0";
  } catch {
    return true;
  }
};
export const setSound = (on: boolean) => {
  try {
    localStorage.setItem(SOUND, on ? "1" : "0");
  } catch {
    /* stockage indisponible */
  }
};

/** Deux notes courtes. Le navigateur l'autorise dès que la personne a touché la page une fois. */
export function chime() {
  if (!soundOn()) return;
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.18;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.32);
    });
    setTimeout(() => void ctx.close(), 900);
  } catch {
    /* son indisponible */
  }
}
