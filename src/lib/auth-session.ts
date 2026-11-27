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
import { hasEnv } from './neon-env';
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

function sessionCookieHeader(): string | undefined {
  const store = cookies();
  const pairs: string[] = [];
  store.getAll().forEach((cookie) => {
    pairs.push(`${cookie.name}=${cookie.value}`);
  });
  return pairs.length ? pairs.join('; ') : undefined;
}

async function identityFromCookie(): Promise<NeonAuthIdentity | null> {
  if (!hasEnv('NEON_AUTH_BASE_URL')) return null;

  const cookieHeader = sessionCookieHeader();
  if (!cookieHeader) return null;

  try {
    const base = (process.env.NEON_AUTH_BASE_URL as string).replace(/\/+$/, '');
    const response = await fetch(`${base}/get-session?disableCookieCache=true`, {
      headers: { cookie: cookieHeader, accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as NeonSessionPayload | null;
    const uid = payload?.user?.id ?? payload?.session?.userId;
    if (!uid) return null;

    const email = payload?.user?.email ?? undefined;
    return {
      uid,
      email,
      name: payload?.user?.name ?? (email ? email.split('@')[0] : undefined),
      picture: payload?.user?.image ?? undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Current signed-in user for server components/layouts.
 * Bearer token wins when present so API-driven renders and navigations agree.
 */
export async function getServerAuth(): Promise<AuthContext | null> {
  const requestHeaders = new Headers(headers());
  const firstPartyToken = cookies().get(SESSION_COOKIE)?.value;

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

/** True when Neon Auth is configured well enough to verify a session. */
export function isAuthConfigured(): boolean {
  return hasEnv('NEON_AUTH_BASE_URL') && hasEnv('NEON_AUTH_JWKS_URL');
}
