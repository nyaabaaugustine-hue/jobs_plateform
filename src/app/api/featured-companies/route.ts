import { inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { companies, db, ensureDb } from '@/db';
import { getOrSet } from '@/lib/cache';
import { FEATURED_COMPANY_NAMES } from '@/lib/featured-companies';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Sparse public company lookup for the sponsored panel (no auth, no PII). */
export async function GET(request: Request) {
  const limitResult = await rateLimit({
    key: `featured-companies:${clientIp(request)}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  try {
    await ensureDb();
    // Cache-aside with stale-on-error: a Postgres blip serves the last-good
    // sponsor panel instead of an empty one (FAULT_TOLERANCE_PLAN.md §5.2).
    const { data: rows } = await getOrSet('companies:featured', 600, () =>
      db
        .select({ id: companies.id, name: companies.name })
        .from(companies)
        .where(inArray(companies.name, [...FEATURED_COMPANY_NAMES]))
        .limit(20),
    );

    return NextResponse.json({ companies: rows }, { headers: { 'Cache-Control': 'public, max-age=300' } });
  } catch (error) {
    console.error('[featured-companies] lookup failed:', error);
    return NextResponse.json({ companies: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
