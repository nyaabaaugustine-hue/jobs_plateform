import { eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, companies, db, ensureDb, jobs, users } from '@/db';
import {
  authErrorResponse,
  canManageApplication,
  requireCapability,
  type AuthContext,
} from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { sendApplicationStatusEmail } from '@/lib/email';
import {
  ALLOWED_APPLICATION_STATUSES,
  canTransitionApplicationStatus,
  type ApplicationStatusValue,
} from '@/lib/query-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isStatus(value: unknown): value is ApplicationStatusValue {
  return (
    typeof value === 'string' &&
    (ALLOWED_APPLICATION_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * PATCH /api/applications/:id  { status, note? }
 *
 * Only the owning employer (company.employerId or users.companyId), a hiring
 * manager/recruiter of that company, or an administrator may move an
 * application through the pipeline.
 */
export async function PATCH(
  request: Request,
  { params }: { params: { id: string } },
) {
  let context: AuthContext;
  try {
    context = await requireCapability(request, 'applications:review');
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    return NextResponse.json(body, { status });
  }

  if (!isUuid(params.id)) {
    return NextResponse.json({ error: 'A valid application id is required.' }, { status: 400 });
  }

  try {
    await ensureDb();

    const body = (await request.json().catch(() => ({}))) as {
      status?: unknown;
      note?: unknown;
    };

    if (!isStatus(body.status)) {
      return NextResponse.json(
        { error: `status must be one of: ${ALLOWED_APPLICATION_STATUSES.join(', ')}` },
        { status: 400 },
      );
    }

    const [row] = await db
      .select({ application: applications, employerId: companies.employerId, companyName: companies.name })
      .from(applications)
      .innerJoin(companies, eq(applications.companyId, companies.id))
      .where(eq(applications.id, params.id))
      .limit(1);

    // Fetch applicant and job details for email notification
    const [applicant] = await db
      .select({ name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, row.application.applicantId))
      .limit(1);

    const [job] = await db
      .select({ title: jobs.title })
      .from(jobs)
      .where(eq(jobs.id, row.application.jobId))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }

    const allowed = canManageApplication(
      context,
      {
        applicantId: row.application.applicantId,
        companyId: row.application.companyId,
      },
      row.employerId,
    );

    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const currentStatus = row.application.status as ApplicationStatusValue;
    if (!canTransitionApplicationStatus(currentStatus, body.status, context.isAdmin)) {
      return NextResponse.json(
        { error: `Cannot transition application from ${currentStatus} to ${body.status}.` },
        { status: 409 },
      );
    }

    const note = typeof body.note === 'string' ? body.note.slice(0, 500) : undefined;
    const newEvent = {
      at: new Date().toISOString(),
      label: `Status changed to ${body.status}`,
      ...(note ? { note } : {}),
    };

    const [updated] = await db
      .update(applications)
      .set({
        status: body.status,
        timelineEvents: sql`coalesce(${applications.timelineEvents}, '[]'::jsonb) || ${JSON.stringify([newEvent])}::jsonb`,
        updatedAt: new Date(),
      })
      .where(eq(applications.id, params.id))
      .returning();

    // Send email notification to candidate (fire-and-forget)
    if (applicant?.email) {
      void sendApplicationStatusEmail({
        to: applicant.email,
        applicantName: applicant.name,
        jobTitle: job?.title ?? 'Unknown Job',
        companyName: row.companyName,
        newStatus: body.status,
        note,
      }).catch((err) => console.error('[email] Application status email failed:', err));
    }

    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error('[api/applications/[id]] PATCH failed:', error);
    return NextResponse.json({ error: 'Could not update the application.' }, { status: 500 });
  }
}
