/**
 * Content-Security-Policy for HTML responses.
 *
 * Built per request in `src/middleware.ts` so every document carries a fresh
 * `nonce`; `src/app/layout.tsx` reads it back through `x-nonce` and puts it on
 * `<html>`, which makes Next.js stamp it on its own `<script>` tags.
 *
 * `script-src` is nonce + `strict-dynamic`: scripts the app injects are allowed
 * through the trust chain of a nonce'd bootstrap script, while injected markup
 * (an XSS payload) has no nonce and is blocked. `'unsafe-inline'` is gone from
 * script-src on purpose. `'unsafe-eval'` is allowed only in development because
 * Next.js React Refresh evaluates modules for hot reload; production builds
 * never receive it.
 *
 * The remaining directives mirror the static policy that used to live in
 * `next.config.js`.
 */

// Browser -> Neon service endpoints. `connect-src` must allow the cross-origin
// Neon Auth server (sign-in/session/JWT), otherwise the CSP falls back to
// default-src 'self' and blocks the identity flow entirely.
const FALLBACK_NEON_AUTH_URL =
  'https://ep-small-moon-bevi35sd.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth';

const authOrigins = [
  process.env.NEXT_PUBLIC_NEON_AUTH_URL,
  process.env.NEON_AUTH_BASE_URL,
  FALLBACK_NEON_AUTH_URL,
]
  .filter(Boolean)
  .map((value) => {
    try {
      return new URL(String(value)).origin;
    } catch {
      return null;
    }
  })
  .filter(Boolean);

const connectSrcEntries = [
  "'self'",
  ...authOrigins,
  ...(process.env.NEON_REALTIME_URL ? [process.env.NEON_REALTIME_URL] : []),
  ...(process.env.AWS_ENDPOINT_URL_S3 ? [process.env.AWS_ENDPOINT_URL_S3] : []),
  'https://*.sentry.io',
];

const connectSrc = [...new Set(connectSrcEntries)].join(' ');

/** CSP for one response; `nonce` must be unique per request. */
export function buildCspHeader(nonce: string): string {
  // React Refresh (dev only) evaluates strings to refresh modules. Keeping this
  // behind NODE_ENV prevents the directive from weakening deployed responses.
  const scriptSrc = process.env.NODE_ENV === 'development'
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`;

  return [
    "default-src 'self'",
    scriptSrc,
    // Radix UI and next-themes write style attributes at runtime.
    "style-src 'self' 'unsafe-inline'",
    // Kept in lockstep with next.config.js `images.remotePatterns`
    // (unsplash + cloudinary only — picsum was removed as unused drift).
    "img-src 'self' blob: data: https://res.cloudinary.com https://images.unsplash.com",
    "font-src 'self'",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    // Sentry Replay and other bundled workers start from a blob URL.
    "worker-src 'self' blob:",
    "base-uri 'self'",
    "form-action 'self'",
    'frame-src https://www.google.com https://maps.google.com',
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
    // CSP violation reporting (plan/100 item 30). report-uri is the legacy
    // directive; report-to points at the Reporting-Endpoints group below.
    'report-to csp-endpoint',
    'report-uri /api/csp-report',
  ].join('; ');
}
