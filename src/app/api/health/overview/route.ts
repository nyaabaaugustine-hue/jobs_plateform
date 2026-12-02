import { count, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDb, notificationOutbox } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { getRedis } from '@/lib/redis';
import { snapshotMetrics } from '@/lib/metrics';
import { withTimeout } from '@/lib/resilience';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/health/overview — the real numbers behind the admin health panel.
 *
 * Replaces the hard-coded values found by the production audit
 * (PRODUCTION_AUDIT.md §5.3): database latency, Redis reachability, outbox
 * backlog, and the process-local degradation counters. Admin-only; failures
 * of individual checks degrade their field instead of failing the endpoint.
 */
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    return NextResponse.json(body, { status });
  }

  const checks = await Promise.allSettled([
    // Database round-trip.
    (async () => {
      const startedAt = Date.now();
      await ensureDb();
      await db.execute(sql`SELECT 1`);
      return { ok: true as const, latencyMs: Date.now() - startedAt };
    })(),
    // Redis reachability (optional dependency; 300 ms budget like its callers).
    (async () => {
      const redis = getRedis();
      if (!redis) return { ok: true as const, configured: false };
      const startedAt = Date.now();
      await withTimeout(() => redis.ping() as Promise<unknown>, 300, 'redis-ping');
      return { ok: true as const, configured: true, latencyMs: Date.now() - startedAt };
    })(),
    // Outbox backlog: pending work and rows that exhausted their attempts.
    (async () => {
      const [pending] = await db
        .select({ total: count() })
        .from(notificationOutbox)
        .where(eq(notificationOutbox.status, 'pending'));
      const [failed] = await db
        .select({ total: count() })
        .from(notificationOutbox)
        .where(eq(notificationOutbox.status, 'failed'));
      return { pending: pending?.total ?? 0, failed: failed?.total ?? 0 };
    })(),
  ]);

  const [dbCheck, redisCheck, outboxDepth] = checks.map((result) =>
    result.status === 'fulfilled' ? result.value : { ok: false as const },
  );

  return NextResponse.json({
    ok: checks.every((r) => r.status === 'fulfilled'),
    database: dbCheck,
    redis: redisCheck,
    outbox: outboxDepth,
    degradation: snapshotMetrics(),
    environment: process.env.NODE_ENV ?? 'unknown',
    checkedAt: new Date().toISOString(),
  });
}
