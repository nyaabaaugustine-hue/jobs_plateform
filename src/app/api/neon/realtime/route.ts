import { NextResponse } from 'next/server';
import { activeJobsQuery, createNeonRealtime } from '@/lib/neon-realtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Returns a sealed live query for the active job feed.
 *
 * Clients can subscribe with `@neon/realtime/client` using the branch's
 * `NEON_REALTIME_URL`, but cannot inspect or alter the SQL or its parameters.
 */
export async function GET(request: Request) {
  try {
    const requested = Number(
      new URL(request.url).searchParams.get('limit') ?? 5,
    );
    const limit = Math.min(Math.max(Number.isFinite(requested) ? requested : 5, 1), 50);

    const realtime = createNeonRealtime();
    const sealedQuery = await realtime.seal({ query: activeJobsQuery(limit) });

    return NextResponse.json({
      ok: true,
      sealedQuery,
      expiresAt: sealedQuery.expiresAt,
      queryFingerprint: sealedQuery.queryFingerprint,
    });
  } catch (error) {
    console.error('[api/neon/realtime] seal failed:', error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Could not seal query',
      },
      { status: 500 },
    );
  }
}
