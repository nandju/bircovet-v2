// Chiffrement des jetons Google et du paramètre « state » OAuth
// (AES-256-GCM, clé TOKEN_ENC_KEY — 32 octets en hexadécimal).
// Le chiffrement authentifié garantit aussi l'intégrité du « state » :
// impossible de le forger ou de le modifier sans la clé du serveur.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const key = (): Buffer | null => {
  const hex = process.env.TOKEN_ENC_KEY?.trim();
  return hex && /^[0-9a-f]{64}$/i.test(hex) ? Buffer.from(hex, "hex") : null;
};

export const tokenEncConfigured = (): boolean => key() !== null;

export function encryptToken(plain: string): string {
  const k = key();
  if (!k) throw new Error("TOKEN_ENC_KEY manquante ou invalide (64 caractères hex attendus)");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `${iv.toString("base64")}.${c.getAuthTag().toString("base64")}.${enc.toString("base64")}`;
}

export function decryptToken(blob: string): string {
  const k = key();
  if (!k) throw new Error("TOKEN_ENC_KEY manquante ou invalide");
  const [iv, tag, enc] = blob.split(".");
  const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(enc, "base64")), d.final()]).toString("utf8");
}
