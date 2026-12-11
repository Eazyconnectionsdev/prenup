// Sends frontend errors to the API (POST /app-issues), where they appear on
// Admin -> Internal Errors alongside the backend's own errors, and to Sentry
// (frontend project) when NEXT_PUBLIC_SENTRY_DSN is set. Sentry's own global
// handlers are switched off (instrumentation-client.ts), so both destinations
// receive exactly the same errors.
//
// What is reported:
//  RUNTIME  an uncaught script error (window "error")
//  PROMISE  a promise rejected with nothing to catch it
//  RENDER   a page crashed into the error screen (app/error.tsx, global-error.tsx)
//  NETWORK  the API could not be reached or timed out (lib/ApiConfig.ts)
// API calls that the server answered with an error are not reported here: the
// backend records its own 5xx, and 4xx are expected answers (validation,
// permissions), not faults.
//
// Reporting must never make things worse, so it is best effort throughout:
// capped per page load, the same error is sent at most once a minute, and any
// failure to send is dropped silently.

import * as Sentry from "@sentry/nextjs";
import { backendUrl } from "@/lib/backendUrl";

export type ClientErrorKind = "RUNTIME" | "PROMISE" | "RENDER" | "NETWORK";

type Extra = {
  name?: string;
  message?: string;
  stack?: string;
  componentStack?: string;
  digest?: string;
  apiMethod?: string;
  apiPath?: string;
  code?: string;
};

const ENDPOINT = `${backendUrl.replace(/\/+$/, "")}/app-issues`;
const MAX_PER_PAGE_LOAD = 25;
const REPEAT_WINDOW_MS = 60_000;

// Noise that is not a fault in this app.
const IGNORED_MESSAGES = [
  /ResizeObserver loop/i, // benign layout notice from the browser
  /^Script error\.?$/i, // a cross-origin script; the browser hides the detail
  /^(AbortError|CanceledError)\b/i, // a request or fetch cancelled on purpose
  /^cancell?ed$/i,
  /The (user|operation) (was )?aborted|signal is aborted/i,
  /NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK/, // Next.js control flow
];
const EXTENSION_SOURCE = /(chrome|moz|safari(-web)?|ms-browser)-extension:\/\//i;

let sent = 0;
const lastSent = new Map<string, number>();

const clip = (v: string | undefined, max: number) => (v && v.length > max ? `${v.slice(0, max)}…` : v);

function firstFrame(stack?: string): string {
  if (!stack) return "";
  const line = stack.split("\n").find((l) => /^\s*at\s|@/.test(l));
  return (line ?? "").trim().replace(/:\d+(:\d+)?\)?$/, "");
}

/** Name, message and stack from whatever was thrown. */
export function describeError(value: unknown): { name?: string; message: string; stack?: string; digest?: string } {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message || String(value),
      stack: value.stack,
      digest: (value as { digest?: string }).digest,
    };
  }
  if (typeof value === "string") return { message: value };
  if (value && typeof value === "object") {
    const v = value as { name?: unknown; message?: unknown; stack?: unknown };
    if (typeof v.message === "string") {
      return {
        name: typeof v.name === "string" ? v.name : undefined,
        message: v.message,
        stack: typeof v.stack === "string" ? v.stack : undefined,
      };
    }
    try {
      return { message: JSON.stringify(value).slice(0, 1000) };
    } catch {
      // fall through
    }
  }
  return { message: String(value) };
}

export function reportClientError(kind: ClientErrorKind, error: unknown, extra: Extra = {}) {
  if (typeof window === "undefined") return;
  try {
    const report = { kind, ...describeError(error), ...extra };
    if (!report.message) report.message = "(no message)";

    const text = `${report.name ?? ""}: ${report.message}`;
    if (IGNORED_MESSAGES.some((r) => r.test(report.message) || r.test(text))) return;
    if (report.stack && EXTENSION_SOURCE.test(report.stack)) return;
    if (report.digest?.startsWith("NEXT_")) return;

    // Once a minute per distinct error, and a hard cap per page load, so a
    // render loop cannot flood the API.
    const key = `${report.name}|${report.message}|${firstFrame(report.stack)}|${report.apiPath ?? ""}`;
    const now = Date.now();
    const previous = lastSent.get(key);
    if (previous && now - previous < REPEAT_WINDOW_MS) return;
    if (sent >= MAX_PER_PAGE_LOAD) return;
    lastSent.set(key, now);
    sent += 1;

    sendToSentry(kind, error, report);

    const body = JSON.stringify({
      ...report,
      message: clip(report.message, 2000),
      stack: clip(report.stack, 8000),
      componentStack: clip(report.componentStack, 4000),
      // Path only: query strings can carry reset and invitation tokens.
      path: window.location.pathname,
    });

    // fetch, not the shared Axios client: its interceptors would report a
    // failed report, and its 401 handling could sign the user out.
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body,
    }).catch(() => undefined);
  } catch {
    // Never let reporting raise an error of its own.
  }
}

function portalOf(pathname: string): string {
  if (/^\/admin(\/|$)/.test(pathname)) return "admin";
  if (/^\/cm(\/|$)/.test(pathname)) return "case-manager";
  if (/^\/lawyer(\/|$)/.test(pathname)) return "lawyer";
  return "client";
}

// "/cases/64f0.../notes" -> "/cases/:id/notes", so one failing endpoint is one Sentry issue.
const normalizeApiPath = (p?: string) =>
  (p ?? "").replace(/\/[0-9a-f]{24}(?=\/|$)/gi, "/:id").replace(/\/\d+(?=\/|$)/g, "/:n");

type Report = Extra & { kind: ClientErrorKind; message: string };

function sendToSentry(kind: ClientErrorKind, error: unknown, r: Report) {
  try {
    if (!Sentry.getClient()) return;
    Sentry.withScope((scope) => {
      scope.setTag("error.kind", kind);
      scope.setTag("portal", portalOf(window.location.pathname));
      if (r.digest) scope.setTag("digest", r.digest);
      if (r.componentStack) scope.setContext("react", { componentStack: r.componentStack });

      if (kind === "NETWORK") {
        // A fresh error rather than the Axios one, which carries the whole
        // request config.
        const api = `${r.apiMethod ?? "GET"} ${normalizeApiPath(r.apiPath)}`;
        scope.setTag("api", api);
        scope.setFingerprint(["network", api, r.code ?? ""]);
        const e = new Error(`${api}: ${r.message}`);
        e.name = r.name || "NetworkError";
        Sentry.captureException(e);
        return;
      }

      if (error instanceof Error) {
        Sentry.captureException(error);
      } else {
        const e = new Error(r.message);
        e.name = r.name || "Error";
        if (r.stack) e.stack = r.stack;
        Sentry.captureException(e);
      }
    });
  } catch {
    // Never let reporting raise an error of its own.
  }
}

let installed = false;

/** Window-level listeners. Called once, from instrumentation-client.ts. */
export function installGlobalErrorHandlers() {
  if (typeof window === "undefined" || installed) return;
  installed = true;

  window.addEventListener("error", (event: ErrorEvent) => {
    if (event.filename && EXTENSION_SOURCE.test(event.filename)) return;
    if (event.error) {
      reportClientError("RUNTIME", event.error);
    } else {
      reportClientError("RUNTIME", event.message, {
        stack: event.filename ? `at ${event.filename}:${event.lineno}:${event.colno}` : undefined,
      });
    }
  });

  window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
    const reason = event.reason as { isAxiosError?: boolean } | undefined;
    // An API call nobody caught: a 5xx is already recorded by the backend,
    // a 4xx is an expected answer, and a network failure is reported by the
    // API client itself.
    if (reason?.isAxiosError) return;
    reportClientError("PROMISE", event.reason);
  });
}
