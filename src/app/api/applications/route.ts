import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, companies, db, ensureDb, jobs, users } from '@/db';
import { authErrorResponse, requireAuth, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { isJobExpired, isPgUniqueViolation } from '@/lib/query-utils';
import { rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/applications
 *  - default: the caller's own applications (applications:read:own)
 *  - `?scope=company`: applications for the caller's company
 *    (applications:read:company) — employers, recruiters, hiring managers, admin
 *
 * Every row is read from Neon Postgres and joined to the live job/company/user
 * rows, so the UI never renders stale local state.
 */
export async function GET(request: Request) {
  try {
    const context = await requireAuth(request);
    await ensureDb();

    const scope = new URL(request.url).searchParams.get('scope');
    const wantsCompany = scope === 'company';

    if (wantsCompany) {
      if (!context.capabilities.has('applications:read:company')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      if (!context.isAdmin && !context.user.companyId) {
        return NextResponse.json({ items: [], count: 0 });
      }

      const condition = context.isAdmin
        ? undefined
        : eq(applications.companyId, context.user.companyId as string);

      const rows = await db
        .select({ application: applications, job: jobs, company: companies, applicant: users })
        .from(applications)
        .innerJoin(jobs, eq(applications.jobId, jobs.id))
        .innerJoin(companies, eq(applications.companyId, companies.id))
        .leftJoin(users, eq(applications.applicantId, users.id))
        .where(condition)
        .orderBy(desc(applications.appliedAt))
        .limit(200);

      return NextResponse.json({ items: rows.map(shapeApplication), scope: 'company' });
    }

    if (!context.capabilities.has('applications:read:own')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const jobIdParam = new URL(request.url).searchParams.get('jobId')?.trim();
    if (jobIdParam && !isUuid(jobIdParam)) {
      return NextResponse.json({ error: 'A valid jobId is required.' }, { status: 400 });
    }

    const ownConditions = [eq(applications.applicantId, context.user.id)];
    if (jobIdParam) ownConditions.push(eq(applications.jobId, jobIdParam));

    const rows = await db
      .select({ application: applications, job: jobs, company: companies, applicant: users })
      .from(applications)
      .innerJoin(jobs, eq(applications.jobId, jobs.id))
      .innerJoin(companies, eq(applications.companyId, companies.id))
      .leftJoin(users, eq(applications.applicantId, users.id))
      .where(and(...ownConditions))
      .orderBy(desc(applications.appliedAt))
      .limit(jobIdParam ? 1 : 200);

    return NextResponse.json({ items: rows.map(shapeApplication), scope: 'own' });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/applications] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

/**
 * POST /api/applications  { jobId, coverLetter? }
 * Enforces one application per user per job and only for active jobs.
 */
export async function POST(request: Request) {
  try {
    const context = await requireCapability(request, 'applications:apply');

    const limitResult = await rateLimit({
      key: `applications:create:${context.user.id}`,
      limit: 10,
      windowMs: 60_000,
    });
    if (!limitResult.success) return tooManyRequests(limitResult);

    await ensureDb();

    const body = (await request.json().catch(() => ({}))) as {
      jobId?: unknown;
      coverLetter?: unknown;
    };

    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    if (!isUuid(jobId)) {
      return NextResponse.json({ error: 'A valid jobId is required.' }, { status: 400 });
    }

    const coverLetter =
      typeof body.coverLetter === 'string' ? body.coverLetter.slice(0, 8000) : null;

    const [job] = await db
      .select({
        id: jobs.id,
        companyId: jobs.companyId,
        employerId: jobs.employerId,
        status: jobs.status,
        expiresAt: jobs.expiresAt,
      })
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!job) {
      return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    }
    if (job.status !== 'active' || isJobExpired(job.expiresAt)) {
      return NextResponse.json({ error: 'This job is not accepting applications.' }, { status: 409 });
    }

    const [existing] = await db
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          eq(applications.jobId, job.id),
          eq(applications.applicantId, context.user.id),
        ),
      )
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: 'You have already applied for this role.', applicationId: existing.id },
        { status: 409 },
      );
    }

    const [created] = await db
      .insert(applications)
      .values({
        jobId: job.id,
        applicantId: context.user.id,
        companyId: job.companyId,
        status: 'APPLIED',
        coverLetter,
        timelineEvents: [
          { at: new Date().toISOString(), label: 'Application submitted' },
        ],
      })
      .returning();

    return NextResponse.json(
      {
        item: created,
        applicant: { id: context.user.id, name: context.user.name, email: context.user.email },
      },
      { status: 201 },
    );
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'You have already applied for this role.' },
        { status: 409 },
      );
    }
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/applications] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}

function shapeApplication(row: {
  application: typeof applications.$inferSelect;
  job: typeof jobs.$inferSelect;
  company: typeof companies.$inferSelect;
  applicant?: typeof users.$inferSelect | null;
}) {
  const { application, job, company, applicant } = row;
  return {
    applicant: applicant
      ? {
          id: applicant.id,
          name: applicant.name,
          email: applicant.email,
          avatar: applicant.avatar ?? null,
          professionalTitle: applicant.professionalTitle ?? null,
        }
      : null,
    skillMatch: application.aiMatchScore ?? null,
    id: application.id,
    status: application.status,
    appliedDate: application.appliedAt.toISOString(),
    coverLetter: application.coverLetter ?? undefined,
    aiMatchScore: application.aiMatchScore ?? undefined,
    timelineEvents: application.timelineEvents ?? [],
    jobId: job.id,
    applicantId: application.applicantId,
    companyId: company.id,
    employerId: job.employerId ?? undefined,
    job: {
      id: job.id,
      slug: job.slug,
      title: job.title,
      location: job.location,
      type: job.type,
      salaryRange: job.salaryRange ?? '',
      company: { id: company.id, name: company.name, logo: company.logo ?? '' },
    },
  };
}
