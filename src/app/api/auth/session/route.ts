import { NextResponse } from 'next/server';
import { verifyNeonAuthToken } from '@/lib/neon-auth';
import { SESSION_COOKIE } from '@/lib/session-cookie';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

/**
 * Bridges the Neon Auth JWT into a first-party, httpOnly cookie.
 *
 * The Neon Auth cookie is set on the auth server's domain, so Next.js
 * middleware and server layouts on the app domain cannot see it. After a
 * successful client sign-in/up we post the verified JWT here and receive a
 * same-origin cookie that `getServerAuth()` and middleware accept.
 */

export const runtime = 'nodejs';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 24 * 7,
};

export async function POST(request: Request) {
  // Brute-force / token-spam brake before any JWKS verification work.
  const limitResult = await rateLimit({
    key: `auth:session:${clientIp(request)}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === 'string' ? body.token.trim() : '';

  if (!token) {
    return NextResponse.json({ error: 'Missing session token.' }, { status: 400 });
  }

  try {
    await verifyNeonAuthToken(token);
  } catch {
    return NextResponse.json({ error: 'Invalid session token.' }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, token, cookieOptions);
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
  return response;
}
