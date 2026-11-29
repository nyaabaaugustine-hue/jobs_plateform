import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDb } from '@/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Lightweight health probe that verifies the configured Postgres/PGlite connection works. */
export async function GET() {
  const startedAt = Date.now();
  try {
    await ensureDb();
    await db.execute(sql`SELECT 1`);

    return NextResponse.json({
      ok: true,
      driver: process.env.DATABASE_URL?.trim() ? 'postgres' : 'pglite',
      latencyMs: Date.now() - startedAt,
    });
  } catch (error) {
    console.error('[api/health/db] failed:', error);
    return NextResponse.json(
      {
        ok: false,
        error:
          process.env.NODE_ENV === 'production'
            ? 'Database unavailable'
            : error instanceof Error
              ? error.message
              : 'Database unavailable',
      },
      { status: 503 },
    );
  }
}
