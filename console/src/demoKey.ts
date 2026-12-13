/**
 * CLÉ PRIVÉE DE DÉMONSTRATION — ne jamais l'utiliser pour de vraies licences.
 * Elle va avec la clé publique de démonstration de Cliva (src/lib/licence.ts, DEMO_PUBLIC_KEY).
 * En production, la console demande la signature au serveur (route /api/plateforme/licences),
 * qui détient la vraie clé privée dans sa variable d'environnement LICENCE_PRIVATE_KEY.
 */
export const DEMO_PRIVATE_KEY: JsonWebKey = {"kty": "EC", "crv": "P-256", "x": "mhqVZBhjGTOgEJPN3ZI_xxmVnb3SQ67obUjKmrOpnZg", "y": "gJ99-BP8cnUO4joBDbcnvN6YxJn8w2-P-O5XZYWG9-w", "d": "ufMm3ewtqtapq3NLglaJg1-u74GmHKagd8UCU_b4xXM"};
