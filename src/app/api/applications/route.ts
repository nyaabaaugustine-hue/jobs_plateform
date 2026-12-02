import { and, desc, eq, inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, candidateResumes, companies, db, ensureDb, jobs, notificationOutbox, users, withTransaction } from '@/db';
import { authErrorResponse, requireAuth, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { isJobExpired, isPgUniqueViolation } from '@/lib/query-utils';
import { rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { resolveCompanyScope } from '@/lib/tenant';
import { OUTBOX_TEMPLATES, tryDispatchNow } from '@/lib/notifications';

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

      const companyIds = await resolveCompanyScope(context);
      if (companyIds && companyIds.length === 0) {
        return NextResponse.json({ items: [], count: 0, scope: 'company' });
      }

      const condition = companyIds === null
        ? undefined
        : inArray(applications.companyId, companyIds);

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
      resumeId?: unknown;
      coverLetter?: unknown;
    };

    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    if (!isUuid(jobId)) {
      return NextResponse.json({ error: 'A valid jobId is required.' }, { status: 400 });
    }

    const resumeId = typeof body.resumeId === 'string' ? body.resumeId.trim() : '';
    if (resumeId && !isUuid(resumeId)) {
      return NextResponse.json({ error: 'A valid CV id is required.' }, { status: 400 });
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
        title: jobs.title,
      })
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    // Fetch company details for employer notification
    const [company] = await db
      .select({ name: companies.name, contactEmail: companies.contactEmail })
      .from(companies)
      .where(eq(companies.id, job?.companyId))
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

    // The CV is required. A specific CV may be chosen; otherwise the candidate's
    // default CV (or most recent one) is used.
    let resume: typeof candidateResumes.$inferSelect | undefined;
    if (resumeId) {
      [resume] = await db
        .select()
        .from(candidateResumes)
        .where(and(
          eq(candidateResumes.id, resumeId),
          eq(candidateResumes.userId, context.user.id),
        ))
        .limit(1);
      if (!resume) {
        return NextResponse.json({ error: 'The selected CV was not found.' }, { status: 404 });
      }
    } else {
      [resume] = await db
        .select()
        .from(candidateResumes)
        .where(eq(candidateResumes.userId, context.user.id))
        .orderBy(desc(candidateResumes.isDefault), desc(candidateResumes.createdAt))
        .limit(1);
    }

    if (!resume) {
      return NextResponse.json(
        {
          error: 'Add a CV to your profile before applying.',
          code: 'RESUME_REQUIRED',
        },
        { status: 400 },
      );
    }

    const profileSnapshot = snapshotProfile(context.user);

    // The application and its promised notifications are written in ONE
    // transaction (outbox pattern, FAULT_TOLERANCE_PLAN.md §5.3): a crash or
    // a failed insert can never leave a confirmed application without its
    // confirmation messages, and a Resend/Slack outage can never lose one —
    // pending outbox rows are re-delivered by /api/cron/outbox.
    const { created, outboxIds } = await withTransaction(async (tx) => {
      const [createdRow] = await tx
        .insert(applications)
        .values({
          jobId: job.id,
          applicantId: context.user.id,
          companyId: job.companyId,
          status: 'APPLIED',
          resumeKey: resume.storageKey,
          resumeName: resume.name,
          profileSnapshot,
          coverLetter,
          timelineEvents: [
            { at: new Date().toISOString(), label: 'Application submitted' },
          ],
        })
        .returning();

      const outboxRows = [
        {
          channel: 'slack' as const,
          template: OUTBOX_TEMPLATES.slackApplicationEvent,
          payload: {
            event: 'submitted',
            applicantName: context.user.name,
            jobTitle: job?.title ?? 'Unknown Job',
            companyName: company?.name ?? 'Chapel Hill',
            applicationId: createdRow.id,
            resumeName: resume.name,
          },
        },
        {
          channel: 'email' as const,
          template: OUTBOX_TEMPLATES.applicationReceivedCandidate,
          payload: {
            to: context.user.email,
            applicantName: context.user.name,
            jobTitle: job?.title ?? 'Unknown Job',
            companyName: company?.name ?? 'Chapel Hill',
          },
        },
        ...(company?.contactEmail
          ? [
              {
                channel: 'email' as const,
                template: OUTBOX_TEMPLATES.applicationReceivedEmployer,
                payload: {
                  to: company.contactEmail,
                  employerName: 'Hiring Team',
                  applicantName: context.user.name,
                  applicantEmail: context.user.email,
                  jobTitle: job?.title ?? 'Unknown Job',
                  companyName: company.name,
                  resumeName: resume.name,
                  applicationId: createdRow.id,
                },
              },
            ]
          : []),
      ];

      const inserted = await tx
        .insert(notificationOutbox)
        .values(outboxRows)
        .returning({ id: notificationOutbox.id });

      return { created: createdRow, outboxIds: inserted.map((row) => row.id) };
    });

    // Best-effort inline delivery; failures stay `pending` for the cron drain
    // and never block the 201 response.
    for (const id of outboxIds) tryDispatchNow(id);

    return NextResponse.json(
      {
        // Never return the raw application row: resumeKey is a private storage
        // path and must only be resolved server-side into a short-lived URL.
        item: {
          id: created.id,
          status: created.status,
          appliedDate: created.appliedAt.toISOString(),
          jobId: created.jobId,
          resumeName: created.resumeName,
          hasResume: Boolean(created.resumeKey),
        },
        applicant: { id: context.user.id, name: context.user.name, email: context.user.email },
        snapshot: {
          resumeId: resume.id,
          resumeName: resume.name,
          profileName: profileSnapshot.name,
        },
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

function textField(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function stringList(value: unknown, maxItems = 40, maxLength = 80): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLength));
}

function recordList(value: unknown, maxItems = 20): unknown[] {
  return Array.isArray(value) ? value.slice(0, maxItems) : [];
}

/**
 * A point-in-time copy of the candidate profile. Applications are historical
 * records, so later profile edits must not rewrite them.
 */
function snapshotProfile(user: typeof users.$inferSelect) {
  const data = user.profileData ?? {};
  return {
    name: user.name,
    email: user.email,
    headline: user.professionalTitle ?? undefined,
    bio: textField(data.bio, 2000),
    location: textField(data.location, 120),
    phone: textField(data.phone, 40),
    skills: stringList(data.skills),
    experience: recordList(data.experience),
    education: recordList(data.education),
  };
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
    resumeName: application.resumeName ?? null,
    hasResume: Boolean(application.resumeKey),
    profileSnapshot: application.profileSnapshot ?? null,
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
