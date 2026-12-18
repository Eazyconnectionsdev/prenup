// import type { NextConfig } from "next";

// const nextConfig: NextConfig = {
//   devIndicators: false
// };

// export default nextConfig;



import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const BACKEND_URL =
  process.env.BACKEND_URL || "https://api.letsprenup.co.uk/api";

const nextConfig: NextConfig = {
  devIndicators: false,

  // Live builds drop console.log and console.info: some printed whole
  // questionnaires and API responses in the browser. console.error and
  // console.warn stay, for real problems. `next dev` keeps them all.
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },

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