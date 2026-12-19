// Réglages Sentry communs aux trois contextes du front (navigateur, serveur
// Node, edge) — utilisés par instrumentation-client.ts et les configs
// sentry.*.config.ts.
//
// Confidentialité : JAMAIS de données personnelles dans Sentry.
// - beforeSend       → utilisateur, corps de requête, en-têtes, cookies et
//   query string supprimés (les corps peuvent contenir l'état de la clinique) ;
// - beforeBreadcrumb → URL des miettes http tronquées au chemin.
import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

export const sentryDsn = (process.env.NEXT_PUBLIC_SENTRY_DSN ?? "").trim() || undefined;

// Environnement signalé à Sentry : « production » seulement quand
// NEXT_PUBLIC_SENTRY_ENV le dit (Vercel prod). En local, les événements sont
// marqués « development » ; NEXT_PUBLIC_SENTRY_ENV=off coupe les envois sans
// retirer le DSN.
export const sentryEnvironment = (process.env.NEXT_PUBLIC_SENTRY_ENV ?? "").trim() || "development";
export const sentryEnabled = sentryEnvironment !== "off";

const stripQuery = (url: string): string => url.split("?")[0];

export const sentryPrivacy = {
  beforeSend(event: ErrorEvent): ErrorEvent {
    delete event.user;
    if (event.request) {
      delete event.request.data;
      delete event.request.headers;
      delete event.request.cookies;
      delete event.request.query_string;
      if (event.request.url) event.request.url = stripQuery(event.request.url);
    }
    return event;
  },
  beforeBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
    if (typeof breadcrumb.data?.url === "string") {
      breadcrumb.data = { url: stripQuery(breadcrumb.data.url) };
    }
    return breadcrumb;
  },
};
