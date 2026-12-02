import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { applications, companies, db, ensureDb } from '@/db';
import {
  authErrorResponse,
  canManageApplication,
  requireAuth,
  type AuthContext,
} from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { getStorage } from '@/lib/neon-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
  const params = await __p;
  let context: AuthContext;
  try {
    context = await requireAuth(request);
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    return NextResponse.json(body, { status });
  }

  if (!isUuid(params.id)) {
    return NextResponse.json({ error: 'A valid application id is required.' }, { status: 400 });
  }

  try {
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
      { applicantId: row.application.applicantId, companyId: row.application.companyId },
      row.employerId,
    );
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    if (!row.application.resumeKey) {
      return NextResponse.json({ error: 'No CV attached to this application.' }, { status: 404 });
    }

    const url = await getStorage().url(row.application.resumeKey, { expiresIn: 3600 });
    return NextResponse.json({ url, name: row.application.resumeName ?? 'CV' });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/applications/[id]/resume] failed:', error);
    return NextResponse.json(body, { status });
  }
}