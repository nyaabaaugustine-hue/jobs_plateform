import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { companies, db, ensureDb, jobInquiries } from '@/db';
import { authErrorResponse, canManageApplication, requireAuth, type AuthContext } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { resolveCompanyScope } from '@/lib/tenant';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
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
    return NextResponse.json({ error: 'A valid inquiry id is required.' }, { status: 400 });
  }

  if (!context.capabilities.has('applications:read:company')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    await ensureDb();
    const [row] = await db
      .select({ inquiry: jobInquiries, employerId: companies.employerId })
      .from(jobInquiries)
      .innerJoin(companies, eq(jobInquiries.companyId, companies.id))
      .where(eq(jobInquiries.id, params.id))
      .limit(1);

    if (!row) return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 });

    const companyIds = await resolveCompanyScope(context);
    const allowed =
      context.isAdmin ||
      (companyIds === null ? true : (companyIds ?? []).includes(row.inquiry.companyId));
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const [updated] = await db
      .update(jobInquiries)
      .set({ readAt: new Date() })
      .where(eq(jobInquiries.id, params.id))
      .returning();

    return NextResponse.json({ item: updated });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/job-inquiries/[id]] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}