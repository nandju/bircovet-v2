// Envoi Web Push (protocole standard : VAPID + chiffrement aes128gcm).
// Isolé derrière un jeton d'injection : les tests e2e le remplacent par un
// enregistreur qui chiffre réellement le message (generateRequestDetails)
// sans appeler les serveurs de Google/Mozilla/Apple.
import webpush from "web-push";

export const PUSH_TRANSPORT = Symbol("PUSH_TRANSPORT");

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface PushSendOptions {
  /** Durée de conservation par le service push si l'appareil est hors ligne (secondes). */
  ttl: number;
  urgency: "normal" | "high";
}

export interface PushTransport {
  /** Renvoie le code HTTP du service push (201 = accepté, 404/410 = abonnement expiré). */
  send(target: PushTarget, payload: string, vapid: VapidConfig, opts: PushSendOptions): Promise<number>;
}

export const webPushTransport: PushTransport = {
  async send(target, payload, vapid, opts) {
    try {
      const res = await webpush.sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        payload,
        { vapidDetails: vapid, TTL: opts.ttl, urgency: opts.urgency, timeout: 10_000 },
      );
      return res.statusCode;
    } catch (e) {
      // WebPushError porte le code HTTP du service push ; autre erreur = réseau.
      const status = (e as { statusCode?: number }).statusCode;
      if (typeof status === "number") return status;
      throw e;
    }
  },
};
