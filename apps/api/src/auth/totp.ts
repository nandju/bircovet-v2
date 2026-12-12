// TOTP (RFC 6238) : HMAC-SHA1, 6 chiffres, période de 30 s — compatible Google Authenticator et Microsoft Authenticator.
// Implémenté avec node:crypto (aucune dépendance) ; secret en base32 (RFC 4648).
import { createHmac, randomBytes } from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_PERIOD_S = 30;

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    // Ne garder que les bits non émis : « value » reste < 2^13 et ne déborde jamais
    // de l'int32 que « << » et « >>> » imposent (bug : secret > 4 octets corrompu).
    value &= (1 << bits) - 1;
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s.replace(/=+$/, "").toUpperCase()) {
    const i = B32.indexOf(ch);
    if (i < 0) continue;
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
      value &= (1 << bits) - 1; // idem encode : les bits consommés sont retirés
    }
  }
  return Buffer.from(out);
}

/** Nouveau secret aléatoire de 160 bits (32 caractères base32). */
export const newTotpSecret = (): string => base32Encode(randomBytes(20));

export function hotp(secret: string, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  msg.writeUInt32BE(counter >>> 0, 4);
  const h = createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

export const totpStep = (nowMs = Date.now()): number => Math.floor(nowMs / 1000 / TOTP_PERIOD_S);
export const totpCode = (secret: string, nowMs = Date.now()): string => hotp(secret, totpStep(nowMs));

/**
 * Vérifie un code à 6 chiffres avec une tolérance d'UNE période avant/après (horloge du téléphone).
 * Renvoie le pas validé (pour refuser le rejeu d'un code déjà utilisé : pas <= lastStep), ou null.
 */
export function verifyTotp(secret: string, code: string, lastStep: number | null | undefined, nowMs = Date.now()): number | null {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const now = totpStep(nowMs);
  for (const step of [now - 1, now, now + 1]) {
    if (lastStep != null && step <= lastStep) continue;
    if (hotp(secret, step) === c) return step;
  }
  return null;
}

/** Adresse otpauth:// lue par les applications d'authentification (via le QR code). */
export const otpauthUrl = (secret: string, account: string, issuer = "Cliva"): string =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${TOTP_PERIOD_S}`;
