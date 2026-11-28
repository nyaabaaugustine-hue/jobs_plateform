/**
 * Canonical public origin of the platform.
 *
 * Social scrapers resolve `og:image` against this, and share buttons build
 * links from it, so it must be the domain that actually serves the app.
 * `NEXT_PUBLIC_APP_URL` is deliberately not used: it is set to localhost for
 * local development and would produce unusable share cards in production.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : null) ??
  'https://jobs-plateform.vercel.app'
).replace(/\/+$/, '');
