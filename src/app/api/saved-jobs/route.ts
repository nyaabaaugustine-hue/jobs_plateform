import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { companies, db, ensureDb, jobs, savedJobs } from '@/db';
import { authErrorResponse, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { isJobExpired } from '@/lib/query-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/saved-jobs — the caller's saved jobs, straight from Postgres. */
export async function GET(request: Request) {
  try {
    const context = await requireCapability(request, 'saved-jobs:manage');
    await ensureDb();

    const rows = await db
      .select({ saved: savedJobs, job: jobs, company: companies })
      .from(savedJobs)
      .innerJoin(jobs, eq(savedJobs.jobId, jobs.id))
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .where(eq(savedJobs.userId, context.user.id))
      .orderBy(desc(savedJobs.createdAt))
      .limit(200);

    return NextResponse.json({
      items: rows.map(({ saved, job, company }) => ({
        jobId: job.id,
        savedAt: saved.createdAt.toISOString(),
        title: job.title,
        slug: job.slug,
        location: job.location,
        type: job.type,
        salaryRange: job.salaryRange ?? '',
        company: { id: company.id, name: company.name, logo: company.logo ?? '' },
      })),
      count: rows.length,
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/saved-jobs] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

/** POST /api/saved-jobs  { jobId } — idempotent save. */
export async function POST(request: Request) {
  try {
    const context = await requireCapability(request, 'saved-jobs:manage');
    await ensureDb();

    const body = (await request.json().catch(() => ({}))) as { jobId?: unknown };
    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    if (!isUuid(jobId)) {
      return NextResponse.json({ error: 'A valid jobId is required.' }, { status: 400 });
    }

    const [job] = await db
      .select({ id: jobs.id, status: jobs.status, expiresAt: jobs.expiresAt })
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!job) {
      return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    }
    if (job.status !== 'active' || isJobExpired(job.expiresAt)) {
      return NextResponse.json({ error: 'Cannot save an inactive or expired job.' }, { status: 409 });
    }

    const [saved] = await db
      .insert(savedJobs)
      .values({ userId: context.user.id, jobId: job.id })
      .onConflictDoNothing()
      .returning();

    return NextResponse.json({ ok: true, jobId: job.id, created: Boolean(saved) }, { status: 201 });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/saved-jobs] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}

/** DELETE /api/saved-jobs?jobId=... */
export async function DELETE(request: Request) {
  try {
    const context = await requireCapability(request, 'saved-jobs:manage');
    await ensureDb();

    const jobId = new URL(request.url).searchParams.get('jobId')?.trim();
    if (!isUuid(jobId)) {
      return NextResponse.json({ error: 'A valid jobId query parameter is required.' }, { status: 400 });
    }

    await db
      .delete(savedJobs)
      .where(and(eq(savedJobs.userId, context.user.id), eq(savedJobs.jobId, jobId)));

    return NextResponse.json({ ok: true, jobId, removed: true });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/saved-jobs] DELETE failed:', error);
    return NextResponse.json(body, { status });
  }
}
