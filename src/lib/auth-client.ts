'use client';

/**
 * Lazy Better Auth client for Neon Auth (managed by Neon).
 *
 * The client is created on first use via dynamic import. Creating it (or even
 * statically importing `@neon/auth`) during server-side rendering breaks Next.js
 * static prerendering with React "Element type is invalid" errors, so all
 * access must go through `getAuthClient()` which resolves the promise lazily.
 *
 * Points at the branch-scoped Neon Auth server injected via
 * `NEXT_PUBLIC_NEON_AUTH_URL` (see `neon env pull` / `neon dev`).
 */

/**
 * Public, browser-facing Neon Auth endpoint for this branch. It is not a
 * secret (the same origin serves the public JWKS), so it is baked in as a
 * fallback: a deployed build must not break just because the Vercel project
 * has not been given `NEXT_PUBLIC_NEON_AUTH_URL` yet. The env var still wins
 * when set, e.g. for a different branch or a custom auth domain.
 */
const FALLBACK_NEON_AUTH_URL =
  'https://ep-small-moon-bevi35sd.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth';

const configuredAuthUrl =
  process.env.NEXT_PUBLIC_NEON_AUTH_URL?.trim() || FALLBACK_NEON_AUTH_URL;

/**
 * Never fall back to localhost in a deployed browser build: that sends the
 * sign-in request to the visitor's own machine and surfaces as "Failed to fetch".
 */
export const neonAuthBaseUrl = configuredAuthUrl.replace(/\/+$/, '');

let authClientPromise: Promise<{
  getSession: (...args: any[]) => Promise<unknown>;
  signIn: { email: (...args: any[]) => Promise<unknown> };
  signUp: { email: (...args: any[]) => Promise<unknown> };
  signOut: (...args: any[]) => Promise<unknown>;
  requestPasswordReset: (...args: any[]) => Promise<unknown>;
  resetPassword: (...args: any[]) => Promise<unknown>;
  sendVerificationEmail: (...args: any[]) => Promise<unknown>;
  verifyEmail: (...args: any[]) => Promise<unknown>;
}> | undefined;

export function getAuthClient(): Promise<unknown> {
  if (!neonAuthBaseUrl) {
    return Promise.reject(
      new Error('NEXT_PUBLIC_NEON_AUTH_URL is not configured for this deployment.'),
    );
  }
  if (!authClientPromise) {
    authClientPromise = (async () => {
      const [{ createAuthClient }, { BetterAuthReactAdapter }] = await Promise.all([
        import('@neon/auth'),
        import('@neon/auth/react/adapters'),
      ]);
      const client = createAuthClient(neonAuthBaseUrl, {
        adapter: BetterAuthReactAdapter(),
      });
      return client;
    })();
  }
  return authClientPromise;
}

/**
 * Resolves the JWKS-verifiable Neon Auth JWT for API calls.
 *
 * Sign-in/sign-up responses only carry the opaque session token, which the
 * server-side verifier rejects. Neon Auth attaches the real JWT to
 * `GET /get-session` responses as the CORS-exposed `set-auth-jwt` header.
 *
 * We deliberately call `/get-session` ourselves instead of going through the
 * SDK's `getSession()`: the SDK short-circuits that call with an in-memory
 * session cache, which can still hold the *previous* user right after a new
 * sign-up/sign-in and would send the wrong identity to our APIs.
 * Anything already shaped like a JWT (3 segments) is used as-is.
 */
export async function resolveNeonJwt(
  authClient: { getSession: (...args: any[]) => Promise<unknown> },
  fallback?: string | null,
): Promise<string | null> {
  const looksLikeJwt = (value: unknown): value is string =>
    typeof value === 'string' && value.split('.').length === 3;

  // Check a local copy so control-flow narrowing does not eliminate the
  // fallback variable for the final return below.
  const candidate = fallback;
  if (looksLikeJwt(candidate)) return candidate;

  // 1) Direct fetch: always hits the auth server and reads the JWT straight
  //    from the `set-auth-jwt` response header (exposed via CORS).
  try {
    const base = neonAuthBaseUrl.replace(/\/+$/, '');
    const res = await fetch(`${base}/get-session?disableCookieCache=true`, {
      credentials: 'include',
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    const jwt = res.headers.get('set-auth-jwt');
    if (looksLikeJwt(jwt)) return jwt;
  } catch {
    // Fall through to the SDK path below.
  }

  // 2) SDK fallback, forced past its session cache via X-Force-Fetch.
  try {
    const res = (await authClient.getSession({
      query: { disableCookieCache: true },
      fetchOptions: { headers: { 'X-Force-Fetch': 'true' } },
    })) as { data?: { session?: { token?: string | null } | null } | null };
    const jwt = res?.data?.session?.token;
    if (looksLikeJwt(jwt)) return jwt;
  } catch {
    // Fall through to the fallback token below.
  }

  return typeof fallback === 'string' && fallback.length > 0 ? fallback : null;
}
