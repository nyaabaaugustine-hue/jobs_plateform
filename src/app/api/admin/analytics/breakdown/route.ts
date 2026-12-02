import { count, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDb, jobs, users } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin-only distribution breakdown for the analytics page.
 *
 * Returns live aggregate counts instead of the placeholder numbers the page
 * used to hard-code, so the charts reflect the same Postgres source of truth
 * as the dashboard metric cards.
 */
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();

    const [roleRows, locationRows] = await Promise.all([
      db
        .select({ role: users.role, total: count() })
        .from(users)
        .groupBy(users.role),
      db
        .select({ location: jobs.location, total: count() })
        .from(jobs)
        .where(eq(jobs.status, 'active'))
        .groupBy(jobs.location),
    ]);

    return NextResponse.json({
      roles: roleRows.map((row) => ({ role: row.role, total: Number(row.total ?? 0) })),
      locations: locationRows
        .map((row) => ({ location: row.location, total: Number(row.total ?? 0) }))
        .sort((a, b) => b.total - a.total),
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/analytics/breakdown] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
