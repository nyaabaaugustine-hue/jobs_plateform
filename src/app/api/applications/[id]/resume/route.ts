import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { applications, companies, db, ensureDb } from '@/db';
import {
  authErrorResponse,
  canManageApplication,
  requireCapability,
} from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { getStorage } from '@/lib/neon-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Presigns the exact CV submitted with an application.
 *
 * Access requires a hiring-side capability and an ownership/tenant check on the
 * application row itself, so guessing an application id never exposes a CV.
 */
export async function GET(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    const context = await requireCapability(request, 'applications:read:company');
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid application id is required.' }, { status: 400 });
    }

    await ensureDb();
    const [row] = await db
      .select({ application: applications, employerId: companies.employerId })
      .from(applications)
      .innerJoin(companies, eq(applications.companyId, companies.id))
      .where(eq(applications.id, params.id))
      .limit(1);

    if (!row) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });

    const allowed = canManageApplication(
      context,
      {
        applicantId: row.application.applicantId,
        companyId: row.application.companyId,
      },
      row.employerId,
    );
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    if (!row.application.resumeKey) {
      return NextResponse.json(
        { error: 'No CV was attached to this application.' },
        { status: 404 },
      );
    }

    const files = getStorage();
    if (!(await files.exists(row.application.resumeKey))) {
      return NextResponse.json({ error: 'The submitted CV could not be found.' }, { status: 404 });
    }

    const url = await files.url(row.application.resumeKey, { expiresIn: 300 });
    return NextResponse.json({
      url,
      name: row.application.resumeName ?? 'Submitted CV',
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/applications/[id]/resume] failed:', error);
    return NextResponse.json(body, { status });
  }
}
