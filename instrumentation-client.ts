// Runs in the browser before the app becomes interactive (Next.js
// instrumentation-client convention).
//  - Sentry (frontend project), when NEXT_PUBLIC_SENTRY_DSN is set.
//  - The listeners that send uncaught frontend errors to Admin -> Internal
//    Errors, and to Sentry (lib/errorReporting.ts).
import * as Sentry from "@sentry/nextjs";
import { installGlobalErrorHandlers } from "@/lib/errorReporting";
import { SENTRY_DATA_COLLECTION, scrubBreadcrumb, scrubEvent } from "@/lib/sentryScrub";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

try {
  if (dsn) {
    Sentry.init({
      dsn,
      environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
      // Errors only; performance tracing uses quota and is opt-in.
      tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE) || 0,
      dataCollection: SENTRY_DATA_COLLECTION,
      integrations: (defaults) =>
        defaults.filter(
          (i) =>
            // Uncaught errors go through lib/errorReporting.ts instead, so
            // Sentry and Internal Errors get the same errors, with the same
            // noise filters and per-page cap (which also protects the quota).
            // BrowserApiErrors would report errors thrown in timers and event
            // handlers itself, skipping those filters (and doubling them up).
            i.name !== "GlobalHandlers" &&
            i.name !== "BrowserApiErrors" &&
            // Console breadcrumbs could carry API responses with personal data.
            i.name !== "Console",
        ),
      beforeSend: (event) => scrubEvent(event),
      beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
    });
  }
} catch {
  // Monitoring must never stop the app from starting.
}

try {
  installGlobalErrorHandlers();
} catch {
  // Error reporting must never stop the app from starting.
}

// Only does anything when tracing is turned on.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
