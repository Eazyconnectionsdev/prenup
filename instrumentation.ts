// Server-side errors in the Next.js app (rendering, route handlers, the
// proxy/middleware) are sent to Sentry, and to the API so they appear on
// Admin -> Internal Errors as "Web server" errors. The browser's error screen
// shows only a digest for these; the same digest is stored with the real
// message.
import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
}

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  try {
    Sentry.captureRequestError(err, request, context);
  } catch {
    // Monitoring must never make an error worse.
  }

  // The server needs an absolute URL; the browser may use the /backend rewrite.
  const base = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "").trim();
  if (!/^https?:\/\//i.test(base)) return;

  const e = (err ?? {}) as { name?: string; message?: string; stack?: string; digest?: string };
  if (e.digest?.startsWith("NEXT_")) return; // redirect / notFound, not faults

  const ua = request.headers["user-agent"];
  const where = `(route ${context.routePath}, ${context.routeType}${
    "renderSource" in context && context.renderSource ? `, ${context.renderSource}` : ""
  })`;

  try {
    await fetch(`${base.replace(/\/+$/, "")}/app-issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "SERVER_RENDER",
        name: e.name,
        message: e.message || String(err),
        stack: `${(e.stack ?? "").slice(0, 8000)}\n${where}`.trim(),
        digest: e.digest,
        path: request.path.split("?")[0],
        userAgent: Array.isArray(ua) ? ua[0] : ua,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // The API may be the thing that is down; nothing more to do.
  }
};
