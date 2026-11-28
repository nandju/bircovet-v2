/**
 * Jeton d'accès signé (HMAC-SHA256) : utilisateur, clinique, rôle, expiration.
 * Squelette volontairement simple ; en production : connexion par mot de passe (argon2),
 * jetons courts + rafraîchissement, révocation, double authentification pour le DG.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { UnauthorizedError } from "./errors.ts";
import type { Role } from "./module.ts";

export interface TokenClaims {
  userId: string;
  clinicId: string;
  role: Role;
  exp: number;
}

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

export function signToken(claims: Omit<TokenClaims, "exp"> & { exp?: number }, secret: string): string {
  const body = b64(JSON.stringify({ ...claims, exp: claims.exp ?? Math.floor(Date.now() / 1000) + 8 * 3600 }));
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(header: string | undefined, secret: string): TokenClaims {
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) throw new UnauthorizedError("Connexion requise.");
  const [body, sig] = token.split(".");
  const expected = createHmac("sha256", secret).update(body ?? "").digest();
  const given = Buffer.from(sig ?? "", "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new UnauthorizedError("Jeton invalide.");
  const claims = JSON.parse(Buffer.from(body!, "base64url").toString()) as TokenClaims;
  if (claims.exp * 1000 < Date.now()) throw new UnauthorizedError("Session expirée.");
  return claims;
}
