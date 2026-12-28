import { DEMO_PUBLIC_KEY } from "./licence";

/** Clé publique utilisée par Cliva : fournie à la construction en production, sinon celle de démonstration. */
export function editorPublicKey(): JsonWebKey {
  try {
    const raw = process.env.NEXT_PUBLIC_LICENCE_PUBLIC_KEY;
    if (raw) return JSON.parse(raw) as JsonWebKey;
  } catch {
    /* clé mal formée : démonstration */
  }
  return DEMO_PUBLIC_KEY;
}
