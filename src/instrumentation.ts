// Instrumentation serveur Next.js : charge la config Sentry du runtime
// concerné, puis branche la capture des erreurs serveur (onRequestError).
import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  } else if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

// Erreurs des Server Components, routes et actions côté Next. Les données
// sensibles sont retirées par le beforeSend des configs (lib/sentry.ts).
export const onRequestError: Instrumentation.onRequestError = Sentry.captureRequestError;
