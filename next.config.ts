// import type { NextConfig } from "next";

// const nextConfig: NextConfig = {
//   devIndicators: false
// };

// export default nextConfig;



import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const PRODUCTION_API = "https://api.letsprenup.co.uk/api";
const BACKEND_URL = process.env.BACKEND_URL || PRODUCTION_API;

// The dev branch is the development site and must never use live data. Stop its
// Vercel build if BACKEND_URL is missing (it would fall back to the live API)
// or points at the live API.
if (
  process.env.VERCEL_GIT_COMMIT_REF === "dev" &&
  BACKEND_URL.includes("//api.letsprenup.co.uk")
) {
  throw new Error(
    "The dev branch must not use the live API. In Vercel, set BACKEND_URL for Preview (branch: dev) to https://api-dev.letsprenup.co.uk/api",
  );
}

const nextConfig: NextConfig = {
  devIndicators: false,

  // Build-time flags the browser needs. Named without the NEXT_PUBLIC_ prefix
  // so Vercel doesn't flag them; listing them here is what puts them in the
  // browser bundle. Only harmless, non-secret values belong here.
  env: {
    // "true" shows the "Fill with dummy data" button in any build, "false"
    // hides it everywhere, unset shows it in development only.
    ENABLE_DUMMY_FILL: process.env.ENABLE_DUMMY_FILL ?? "",
  },

  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${BACKEND_URL}/:path*`,
      },
    ];
  },
};

// Sentry: on a production build, uploads the source maps so stack traces
// show the real code, then removes the browser source maps from the output
// so they are not served publicly. Needs SENTRY_ORG, SENTRY_PROJECT and
// SENTRY_AUTH_TOKEN in the build environment; without the token the build
// works as before and nothing is uploaded. The EU region is read from the
// token.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});