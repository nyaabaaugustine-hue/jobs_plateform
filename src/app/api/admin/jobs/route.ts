import { and, asc, count, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, companies, db, ensureDb, jobs, notificationOutbox, withTransaction } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { invalidateCache } from '@/lib/cache';
import { jobMutationSchema, jobSlug, resolveJobCompany, shapeManagedJob } from '@/lib/job-management';
import { OUTBOX_TEMPLATES, tryDispatchNow } from '@/lib/notifications';
import { escapeLike } from '@/lib/query-utils';
import { rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const context = await requireAdmin(request);
    await ensureDb();

    const searchParams = new URL(request.url).searchParams;
    const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 50, 1), 100);
    const offset = Math.max(Number(searchParams.get('offset')) || 0, 0);
    const search = searchParams.get('q')?.trim();
    const status = searchParams.get('status')?.trim();
    if (status && !['draft', 'active', 'closed', 'archived'].includes(status)) {
      return NextResponse.json({ error: 'Invalid listing status filter.' }, { status: 400 });
    }
    const conditions = [];
    if (search) {
      const pattern = `%${escapeLike(search)}%`;
      conditions.push(or(ilike(jobs.title, pattern), ilike(companies.name, pattern))!);
    }
    if (status && ['draft', 'active', 'closed', 'archived'].includes(status)) {
      conditions.push(eq(jobs.status, status as typeof jobs.$inferSelect.status));
    }
    const where = conditions.length ? and(...conditions) : undefined;
    const rows = await db
      .select({ job: jobs, company: companies })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .where(where)
      .orderBy(desc(jobs.postedAt))
      .limit(limit)
      .offset(offset);
    const jobIds = rows.map(({ job }) => job.id);
    const [countRow, companiesRows, applicantCounts] = await Promise.all([
      db
        .select({ total: count() })
        .from(jobs)
        .innerJoin(companies, eq(jobs.companyId, companies.id))
        .where(where),
      db
        .select({ id: companies.id, name: companies.name })
        .from(companies)
        .orderBy(asc(companies.name)),
      jobIds.length
        ? db
            .select({ jobId: applications.jobId, total: count() })
            .from(applications)
            .where(inArray(applications.jobId, jobIds))
            .groupBy(applications.jobId)
        : Promise.resolve([]),
    ]);

    const countsByJob = new Map(applicantCounts.map((row) => [row.jobId, row.total]));
    return NextResponse.json({
      items: rows.map(({ job, company }) =>
        shapeManagedJob(job, company, countsByJob.get(job.id) ?? 0),
      ),
      total: countRow[0]?.total ?? 0,
      companies: companiesRows,
      limit,
      offset,
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/jobs] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireAdmin(request);
    const limitResult = await rateLimit({
      key: `admin:jobs:create:${context.user.id}`,
      limit: 30,
      windowMs: 60_000,
    });
    if (!limitResult.success) return tooManyRequests(limitResult);

    await ensureDb();
    const body = await request.json().catch(() => null);
    const parsed = jobMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the job details and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const company = await resolveJobCompany(context, parsed.data.companyId);
    if (!company) {
      return NextResponse.json({ error: 'Select a valid company for this listing.' }, { status: 400 });
    }
    if (
      parsed.data.status === 'active' &&
      parsed.data.expiresAt &&
      new Date(parsed.data.expiresAt) <= new Date()
    ) {
      return NextResponse.json({ error: 'An active listing must have a future closing date.' }, { status: 400 });
    }

    const [job] = await db
      .insert(jobs)
      .values({
        title: parsed.data.title,
        slug: jobSlug(parsed.data.title, company.slug),
        description: parsed.data.description,
        requirements: parsed.data.requirements || null,
        companyId: company.id,
        employerId: company.employerId ?? context.user.id,
        location: parsed.data.location,
        type: parsed.data.type,
        experienceLevel: parsed.data.experienceLevel,
        salaryRange: parsed.data.salaryRange || null,
        skills: parsed.data.skills,
        isUrgent: parsed.data.isUrgent,
        status: parsed.data.status,
        category: parsed.data.category || null,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      })
      .returning();

    // 📣 Notify Slack when a new job is posted — persisted to the outbox in
    // the same transaction as the listing (never lost), delivered inline so
    // the response no longer waits on Slack's latency.
    const outboxIds = await withTransaction(async (tx) => {
      const inserted = await tx
        .insert(notificationOutbox)
        .values({
          channel: 'slack' as const,
          template: OUTBOX_TEMPLATES.slackJobPosted,
          payload: {
            title: job.title,
            companyName: company.name,
            location: job.location,
            type: job.type,
            experienceLevel: job.experienceLevel,
            salaryRange: job.salaryRange || undefined,
            Urgent: job.isUrgent,
            environment: process.env.NODE_ENV,
          },
        })
        .returning({ id: notificationOutbox.id });
      return inserted.map((r) => r.id);
    });
    for (const id of outboxIds) tryDispatchNow(id);

    // New listings change the public feed, homepage counts and sponsor panel.
    invalidateCache(['jobs:feed:items:v1', 'home:job-breakdown:v1', 'companies:featured']);

    return NextResponse.json(
      { item: shapeManagedJob(job, company) },
      { status: 201 },
    );
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/jobs] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}
