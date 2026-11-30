// Sentry côté serveur Next (Node) — chargé par instrumentation.ts.
import * as Sentry from "@sentry/nextjs";
import { sentryDsn, sentryPrivacy } from "@/lib/sentry";

if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    ...sentryPrivacy,
  });
}
