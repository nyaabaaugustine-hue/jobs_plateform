import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDb, jobs, companies, users, applications } from '@/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Health probe that proves the configured Postgres/PGlite connection works. */
export async function GET() {
  try {
    await ensureDb();

    const [jobCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobs);
    const [companyCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(companies);
    const [userCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users);
    const [applicationCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(applications);

    return NextResponse.json({
      ok: true,
      driver: process.env.DATABASE_URL?.trim() ? 'postgres' : 'pglite',
      counts: {
        jobs: jobCount.count,
        companies: companyCount.count,
        users: userCount.count,
        applications: applicationCount.count,
      },
    });
  } catch (error) {
    console.error('[api/health/db] failed:', error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Database unavailable',
      },
      { status: 503 },
    );
  }
}
