import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, ensureDb, supportTickets } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ticketUpdateSchema = z.object({
  status: z.enum(['open', 'pending', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
});

export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    await requireAdmin(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid ticket id is required.' }, { status: 400 });
    }
    await ensureDb();

    const body = await request.json().catch(() => null);
    const parsed = ticketUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid ticket update.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const updates: Partial<typeof supportTickets.$inferInsert> = { updatedAt: new Date() };
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.priority !== undefined) updates.priority = parsed.data.priority;

    const [updated] = await db
      .update(supportTickets)
      .set(updates)
      .where(eq(supportTickets.id, params.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: 'Support ticket not found.' }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/support/[id]] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}
