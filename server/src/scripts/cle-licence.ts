/**
 * Génère la paire de clés de signature des licences (à faire UNE fois, par l'éditeur).
 * - LICENCE_PRIVATE_KEY : à mettre dans le .env du serveur de l'éditeur, nulle part ailleurs.
 * - NEXT_PUBLIC_LICENCE_PUBLIC_KEY : à fournir à la construction de Cliva (elle ne permet que de vérifier).
 * Usage : npx tsx src/scripts/cle-licence.ts
 */
import { webcrypto } from "node:crypto";

const k = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const pick = (j: JsonWebKey, keys: string[]) => Object.fromEntries(keys.map((x) => [x, (j as Record<string, unknown>)[x]]));
const pub = pick(await webcrypto.subtle.exportKey("jwk", k.publicKey), ["kty", "crv", "x", "y"]);
const priv = pick(await webcrypto.subtle.exportKey("jwk", k.privateKey), ["kty", "crv", "x", "y", "d"]);
console.log(`# Serveur de l'éditeur (.env, secret) :\nLICENCE_PRIVATE_KEY='${JSON.stringify(priv)}'\n`);
console.log(`# Construction de Cliva (public) :\nNEXT_PUBLIC_LICENCE_PUBLIC_KEY='${JSON.stringify(pub)}'`);
