// Privacy rules for Sentry (frontend project), shared by the browser, the
// Next.js server and the edge runtime. The portals show legal and financial
// personal data, and URLs can carry reset and invitation tokens, so events
// leave without cookies, headers beyond the basics, request bodies, query
// strings or user details.

import type * as Sentry from "@sentry/nextjs";

type DataCollection = NonNullable<NonNullable<Parameters<typeof Sentry.init>[0]>["dataCollection"]>;

/** What the SDK may collect on its own. */
export const SENTRY_DATA_COLLECTION: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ["user-agent", "content-type", "accept"] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

// Request headers an event may keep. The Next.js server's request errors list
// every header, which dataCollection does not filter there, so allow-list.
const ALLOWED_HEADERS = new Set(["host", "user-agent", "content-type", "accept"]);

const stripQuery = (u: unknown) => (typeof u === "string" ? u.split(/[?#]/)[0] : u);

type Scrubbable = {
  request?: { url?: string; query_string?: unknown; cookies?: unknown; data?: unknown; headers?: Record<string, string> };
  user?: { id?: string | number } & Record<string, unknown>;
  breadcrumbs?: { data?: Record<string, unknown> }[];
};

/** Second layer after dataCollection: strip anything personal that still got in. */
export function scrubEvent<T>(event: T): T {
  const e = event as unknown as Scrubbable;
  if (e.request) {
    delete e.request.data;
    delete e.request.cookies;
    delete e.request.query_string;
    if (e.request.url) e.request.url = stripQuery(e.request.url) as string;
    if (e.request.headers) {
      for (const h of Object.keys(e.request.headers)) if (!ALLOWED_HEADERS.has(h.toLowerCase())) delete e.request.headers[h];
    }
  }
  if (e.user) e.user = e.user.id !== undefined ? { id: e.user.id } : {};
  for (const b of e.breadcrumbs ?? []) scrubBreadcrumbData(b.data);
  return event;
}

function scrubBreadcrumbData(data?: Record<string, unknown>) {
  if (!data) return;
  for (const k of ["url", "from", "to"]) if (k in data) data[k] = stripQuery(data[k]);
}

export function scrubBreadcrumb<T extends { data?: Record<string, unknown> }>(breadcrumb: T): T {
  scrubBreadcrumbData(breadcrumb.data);
  return breadcrumb;
}
