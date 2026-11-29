import { NextResponse } from 'next/server';
import { verifyNeonAuthToken } from '@/lib/neon-auth';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Verifies a Neon Auth bearer token with the injected JWKS URL.
 * A missing or invalid token returns 401; a valid token returns its subject,
 * issue time and expiry without echoing the whole payload.
 */
export async function GET(request: Request) {
  const limitResult = await rateLimit({
    key: `auth:verify:${clientIp(request)}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ')
    ? header.slice(7).trim()
    : '';

  if (!token) {
    return NextResponse.json(
      { ok: false, error: 'Missing bearer token' },
      { status: 401 },
    );
  }

  try {
    const payload = await verifyNeonAuthToken(token);
    return NextResponse.json({
      ok: true,
      sub: payload.sub ?? null,
      iat: payload.iat ?? null,
      exp: payload.exp ?? null,
    });
  } catch (error) {
    console.error('[api/neon/auth/verify] rejected token:', error);
    return NextResponse.json(
      { ok: false, error: 'Invalid token' },
      { status: 401 },
    );
  }
}
