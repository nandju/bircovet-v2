// Suivi des erreurs côté navigateur (Sentry, offre gratuite) — exécuté avant
// l'hydratation React. Sans NEXT_PUBLIC_SENTRY_DSN : aucun envoi, l'appli
// fonctionne normalement. Aucune donnée personnelle (voir lib/sentry.ts).
import * as Sentry from "@sentry/nextjs";
import { sentryDsn, sentryEnabled, sentryEnvironment, sentryPrivacy } from "@/lib/sentry";

if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: sentryEnvironment,
    enabled: sentryEnabled,
    ...sentryPrivacy,
  });
}
