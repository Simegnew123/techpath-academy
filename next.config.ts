import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

// Production CSP drops 'unsafe-eval' (React Refresh needs it in dev only)
// and adds upgrade-insecure-requests. 'unsafe-inline' stays in script-src
// because Next.js injects inline bootstrap scripts (nonce-based CSP would
// require middleware + full dynamic rendering).
const isProd = process.env.NODE_ENV === "production";
const csp = [
  "default-src 'self'",
  isProd ? "script-src 'self' 'unsafe-inline'" : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https: blob:",
  // Allow Sentry ingest endpoints for error reporting
  "connect-src 'self' https://*.ingest.sentry.io https://sentry.io",
  "media-src 'self' https: blob:",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
        ],
      },
    ];
  },
};

// Wrap Next.js config with Sentry.
// Source map upload is disabled when SENTRY_AUTH_TOKEN is not set,
// so builds work without any Sentry credentials.
export default withSentryConfig(nextConfig, {
  // Do not upload source maps unless auth token is set
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
  // Silence build-time logs
  silent: true,
});
