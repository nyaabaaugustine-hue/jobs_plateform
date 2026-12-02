import { and, count, gte, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, db, ensureDb, jobs, users } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clampDays(value: string | null): number {
  const n = Number(value ?? 90);
  if (!Number.isFinite(n)) return 90;
  return Math.min(365, Math.max(7, Math.floor(n)));
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();
    const { searchParams } = new URL(request.url);
    const days = clampDays(searchParams.get('days'));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Build day buckets in JS to ensure continuous axis; fill with DB aggregates.
    const [appRows, jobRows, userRows] = await Promise.all([
      db
        .select({
          day: sql<string>`date_trunc('day', ${applications.appliedAt})::date::text`,
          total: count(),
        })
        .from(applications)
        .where(gte(applications.appliedAt, since))
        .groupBy(sql`date_trunc('day', ${applications.appliedAt})`),
      db
        .select({
          day: sql<string>`date_trunc('day', ${jobs.postedAt})::date::text`,
          total: count(),
        })
        .from(jobs)
        .where(and(gte(jobs.postedAt, since), sql`${jobs.status} = 'active'`))
        .groupBy(sql`date_trunc('day', ${jobs.postedAt})`),
      db
        .select({
          day: sql<string>`date_trunc('day', ${users.createdAt})::date::text`,
          total: count(),
        })
        .from(users)
        .where(gte(users.createdAt, since))
        .groupBy(sql`date_trunc('day', ${users.createdAt})`),
    ]);

    const toMap = (rows: { day: string; total: number }[]) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(String(r.day).slice(0, 10), Number(r.total ?? 0));
      return m;
    };
    const apps = toMap(appRows as any);
    const jobsMap = toMap(jobRows as any);
    const usersMap = toMap(userRows as any);

    const series: { date: string; applications: number; activeJobs: number; newUsers: number }[] = [];
    const start = new Date(since);
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(0, 0, 0, 0);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      series.push({
        date: key,
        applications: apps.get(key) ?? 0,
        activeJobs: jobsMap.get(key) ?? 0,
        newUsers: usersMap.get(key) ?? 0,
      });
    }

    return NextResponse.json({ series, days });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/analytics/series] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
