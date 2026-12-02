/**
 * Server-side session resolution for server components and layouts.
 *
 * Two identity paths, both ending at the Neon Auth identity -> Neon Postgres
 * profile bridge:
 *
 * 1. `Authorization: Bearer <Neon Auth JWT>` — used by fetch calls.
 * 2. The Neon Auth session cookie — used by browser navigations. The cookie is
 *    forwarded to the branch's Neon Auth server (`/get-session`), which returns
 *    the signed-in user for that session.
 *
 * Nothing is read from client-controlled storage, and failures close the gate
 * (`null`) instead of letting a request through.
 */
import { cookies, headers } from 'next/headers';
import { getNeonAuthIdentityFromRequest, type NeonAuthIdentity } from './neon-auth';
import { authContextFromIdentity, type AuthContext } from './authz';
import { neonAuthBaseUrlServer } from './neon-auth-urls';
import { SESSION_COOKIE } from './session-cookie';

type NeonSessionPayload = {
  user?: {
    id?: string;
    email?: string | null;
    name?: string | null;
    image?: string | null;
  } | null;
  session?: { userId?: string } | null;
};

async function sessionCookieHeader(): Promise<string | undefined> {
  // Next 15: `cookies()` returns a Promise.
  const store = await cookies();
  const pairs: string[] = [];
  store.getAll().forEach((cookie: { name: string; value: string }) => {
    pairs.push(`${cookie.name}=${cookie.value}`);
  });
  return pairs.length ? pairs.join('; ') : undefined;
}

/** Env-configured auth server first, then the built-in public endpoint. */
function authServerBases(): string[] {
  const bases: string[] = [];
  for (const value of [process.env.NEON_AUTH_BASE_URL, neonAuthBaseUrlServer]) {
    const trimmed = value?.trim().replace(/\/+$/, '');
    if (trimmed && !bases.includes(trimmed)) bases.push(trimmed);
  }
  return bases;
}

async function identityFromCookie(): Promise<NeonAuthIdentity | null> {
  const cookieHeader = await sessionCookieHeader();
  if (!cookieHeader) return null;

  for (const base of authServerBases()) {
    try {
      const response = await fetch(`${base}/get-session?disableCookieCache=true`, {
        headers: { cookie: cookieHeader, accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) continue;

      const payload = (await response.json()) as NeonSessionPayload | null;
      const uid = payload?.user?.id ?? payload?.session?.userId;
      if (!uid) continue;

      const email = payload?.user?.email ?? undefined;
      return {
        uid,
        email,
        name: payload?.user?.name ?? (email ? email.split('@')[0] : undefined),
        picture: payload?.user?.image ?? undefined,
      };
    } catch {
      // Try the next configured auth server.
    }
  }

  return null;
}

/**
 * Current signed-in user for server components/layouts.
 * Bearer token wins when present so API-driven renders and navigations agree.
 */
export async function getServerAuth(): Promise<AuthContext | null> {
  // Next 15: `headers()` and `cookies()` return Promises.
  const requestHeaders = new Headers(await headers());
  const firstPartyToken = (await cookies()).get(SESSION_COOKIE)?.value;

  // The first-party cookie is the bridge set by /api/auth/session after a
  // client sign-in. Treat it exactly like a bearer token so server layouts and
  // API-driven renders agree on the signed-in identity.
  if (firstPartyToken && !requestHeaders.has('authorization')) {
    requestHeaders.set('authorization', `Bearer ${firstPartyToken}`);
  }

  const requestLike = {
    headers: requestHeaders,
  } as unknown as Request;

  let identity: NeonAuthIdentity | null = null;
  try {
    identity = await getNeonAuthIdentityFromRequest(requestLike);
  } catch {
    identity = null;
  }

  if (!identity) identity = await identityFromCookie();
  if (!identity) return null;

  try {
    return await authContextFromIdentity(identity);
  } catch (error) {
    console.error('[auth-session] could not load the profile:', error);
    return null;
  }
}

/**
 * True when Neon Auth can verify a session. Always true now that the public
 * endpoints have built-in fallbacks; kept for call sites that gate UI on it.
 */
export function isAuthConfigured(): boolean {
  return Boolean(neonAuthBaseUrlServer);
}

/**
 * Safe no-throw identity extraction for use during SSR / edge runs where
 * headers/cookies may have a different shape. Returns null instead of throwing.
 */
export async function getNeonAuthIdentitySafe(
  request: Request | null,
): Promise<NeonAuthIdentity | null> {
  if (!request) return null;
  try {
    return await getNeonAuthIdentityFromRequest(request);
  } catch {
    return null;
  }
}

/**
 * Safe wrapper to prevent "Cannot read properties of null" errors when the
 * Neon Auth client is not yet available (e.g. during early hydration on /login).
 * Callers should guard with `if (!client) ...` before accessing `.get()` etc.
 */
export function getAuthClientSafe(): unknown {
  // On the server (next/headers available) we return null intentionally so
  // callers guard; on the client this is a no-op placeholder.
  return null;
}
