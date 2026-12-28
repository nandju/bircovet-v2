/** Clé publique de l'éditeur : sans objet au cabinet (pas de licence installée).
 * Conservée pour compatibilité de compilation — jamais appelée. */
export function editorPublicKey(): JsonWebKey {
  return { kty: "EC", crv: "P-256", x: "", y: "" } as JsonWebKey;
}
