import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { companies, db, ensureDb, jobInquiries } from '@/db';
import { authErrorResponse, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { resolveCompanyScope } from '@/lib/tenant';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Marks one inquiry read (or unread) for the owning company or an admin. */
export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    const context = await requireCapability(request, 'applications:read:company');
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid inquiry id is required.' }, { status: 400 });
    }

    await ensureDb();
    const [row] = await db
      .select({ inquiry: jobInquiries, employerId: companies.employerId })
      .from(jobInquiries)
      .innerJoin(companies, eq(jobInquiries.companyId, companies.id))
      .where(eq(jobInquiries.id, params.id))
      .limit(1);

    if (!row) return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 });

    if (!context.isAdmin) {
      const companyIds = await resolveCompanyScope(context);
      if (!companyIds?.includes(row.inquiry.companyId)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const body = (await request.json().catch(() => ({}))) as { read?: unknown };
    const read = body.read !== false;

    const [updated] = await db
      .update(jobInquiries)
      .set({ readAt: read ? new Date() : null })
      .where(eq(jobInquiries.id, row.inquiry.id))
      .returning();

    return NextResponse.json({
      inquiry: {
        id: updated.id,
        readAt: updated.readAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/job-inquiries/[id]] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}
