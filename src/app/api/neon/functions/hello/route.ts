import { NextResponse } from 'next/server';
import { neonFunctionUrl } from '@/lib/neon-env';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Calls the `hello` function declared in neon.ts and deployed by neon deploy. */
export async function GET(request: Request) {
  const limitResult = await rateLimit({
    key: `neon:functions:hello:${clientIp(request)}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  try {
    const url = neonFunctionUrl('hello');
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    const body = await response.text();

    return NextResponse.json({
      ok: response.ok,
      status: response.status,
      url,
      body: body.slice(0, 1000),
    });
  } catch (error) {
    console.error('[api/neon/functions/hello] call failed:', error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Function call failed',
      },
      { status: 500 },
    );
  }
}
