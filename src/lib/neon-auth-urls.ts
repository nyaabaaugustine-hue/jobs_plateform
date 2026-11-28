/**
 * Public Neon Auth endpoints for this branch.
 *
 * Both the Auth base URL and its JWKS document are public endpoints (no secret),
 * so they are baked in as fallbacks. A deployment whose host has not been given
 * `NEON_AUTH_BASE_URL` / `NEON_AUTH_JWKS_URL` would otherwise reject every
 * signed-in request with 401. Env vars still win when present, e.g. for another
 * branch or a custom auth domain.
 */
const FALLBACK_AUTH_BASE_URL =
  'https://ep-small-moon-bevi35sd.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth';

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

/** Base URL used for server-side calls to Neon Auth (`/get-session`, JWKS). */
export const neonAuthBaseUrlServer = trimTrailingSlash(
  process.env.NEON_AUTH_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_NEON_AUTH_URL?.trim() ||
    FALLBACK_AUTH_BASE_URL,
);

/** JWKS document used to verify Neon Auth JWTs. */
export const neonAuthJwksUrl =
  process.env.NEON_AUTH_JWKS_URL?.trim() ||
  `${neonAuthBaseUrlServer}/.well-known/jwks.json`;

/** Neon Auth tokens are issued with the base URL's origin as `iss`/`aud`. */
export function neonAuthIssuerOrigin(): string {
  try {
    return new URL(neonAuthBaseUrlServer).origin;
  } catch {
    return new URL(FALLBACK_AUTH_BASE_URL).origin;
  }
}
