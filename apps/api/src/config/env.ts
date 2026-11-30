// Chargement et validation des variables d'environnement.
// L'API REFUSE de démarrer s'il manque une variable obligatoire :
// c'est le but de `validateEnv()`, appelé tout au début de main.ts.
import "dotenv/config";

// Variables exigées AU DÉMARRAGE de l'API : ajouter ici toute nouvelle
// variable obligatoire en production.
const REQUIRED = [
  "DATABASE_URL",
  "DIRECT_URL",
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
] as const;

// Variables exigées uniquement par les tests e2e et le seed de
// démonstration — JAMAIS par le démarrage normal de l'API.
type TestOnlyName = "DATABASE_URL_TEST" | "SEED_PASSWORD";

// Variables optionnelles reconnues (documentées dans .env.example).
type OptionalName =
  | "CORS_ORIGIN"
  | "API_PUBLIC_ORIGIN"
  | "PORT"
  | "ALERT_SCAN_DISABLED"
  | "BACKUP_DISABLED"
  | "GEMINI_API_KEY"
  | "GEMINI_MODEL"
  | "GEMINI_TRANSCRIBE_MODEL"
  | "VAPID_PUBLIC_KEY"
  | "VAPID_PRIVATE_KEY"
  | "VAPID_SUBJECT"
  | "SENTRY_DSN";

export type EnvName = (typeof REQUIRED)[number] | TestOnlyName | OptionalName;

/** Vérifie que chaque variable obligatoire est définie et non vide. */
export function validateEnv(): void {
  const missing = REQUIRED.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    // On n'affiche jamais les VALEURS, seulement les noms manquants.
    throw new Error(
      `Variables d'environnement manquantes : ${missing.join(", ")}. ` +
        `Remplissez apps/api/.env (voir .env.example).`,
    );
  }
}

/** Lit une variable validée (à appeler après validateEnv()). */
export function env(name: EnvName): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement absente : ${name}`);
  return value;
}
