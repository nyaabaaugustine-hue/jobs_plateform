import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, companies, db, ensureDb } from '@/db';
import {
  authErrorResponse,
  canManageApplication,
  requireCapability,
  type AuthContext,
} from '@/lib/authz';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_STATUSES = [
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFER',
  'HIRED',
  'REJECTED',
] as const;

type ApplicationStatus = (typeof ALLOWED_STATUSES)[number];

function isStatus(value: unknown): value is ApplicationStatus {
  return typeof value === 'string' && (ALLOWED_STATUSES as readonly string[]).includes(value);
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
        { error: `status must be one of: ${ALLOWED_STATUSES.join(', ')}` },
        { status: 400 },
      );
    }

    const [row] = await db
      .select({ application: applications, employerId: companies.employerId })
      .from(applications)
      .innerJoin(companies, eq(applications.companyId, companies.id))
      .where(eq(applications.id, params.id))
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

    const note = typeof body.note === 'string' ? body.note.slice(0, 500) : undefined;
    const timeline = [
      ...(row.application.timelineEvents ?? []),
      {
        at: new Date().toISOString(),
        label: `Status changed to ${body.status}`,
        ...(note ? { note } : {}),
      },
    ];

    const [updated] = await db
      .update(applications)
      .set({
        status: body.status,
        timelineEvents: timeline,
        updatedAt: new Date(),
      })
      .where(eq(applications.id, params.id))
      .returning();

    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error('[api/applications/[id]] PATCH failed:', error);
    return NextResponse.json({ error: 'Could not update the application.' }, { status: 500 });
  }
}
