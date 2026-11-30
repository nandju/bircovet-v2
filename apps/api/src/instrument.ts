// Suivi des erreurs Sentry (offre gratuite) — importé EN PREMIER par main.ts,
// avant tout le reste, pour capter aussi les erreurs de démarrage.
//
// Confidentialité : JAMAIS de données personnelles dans Sentry.
// - beforeSend       → utilisateur, corps de requête, en-têtes, cookies et
//   query string supprimés (les corps peuvent contenir l'état de la clinique) ;
// - beforeBreadcrumb → URL des requêtes sortantes tronquées au chemin.
import "dotenv/config";
import * as Sentry from "@sentry/nestjs";

const dsn = process.env.SENTRY_DSN?.trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV ?? "development",
    beforeSend(event) {
      delete event.user;
      if (event.request) {
        delete event.request.data;
        delete event.request.headers;
        delete event.request.cookies;
        delete event.request.query_string;
        if (event.request.url) event.request.url = event.request.url.split("?")[0];
      }
      return event;
    },
    beforeBreadcrumb(breadcrumb) {
      if (typeof breadcrumb.data?.url === "string") {
        breadcrumb.data = { url: breadcrumb.data.url.split("?")[0] };
      }
      return breadcrumb;
    },
  });
}
