import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDb, supportTickets, users } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();

    const rows = await db
      .select({ ticket: supportTickets, user: users })
      .from(supportTickets)
      .leftJoin(users, eq(supportTickets.userId, users.id))
      .orderBy(desc(supportTickets.createdAt))
      .limit(100);

    return NextResponse.json({
      items: rows.map(({ ticket, user }) => ({
        id: ticket.id,
        subject: ticket.subject,
        message: ticket.message,
        status: ticket.status,
        priority: ticket.priority,
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
        user: {
          id: user?.id ?? '',
          name: user?.name ?? 'Anonymous user',
          email: user?.email ?? '',
          avatar: user?.avatar ?? '',
          role: user?.role ?? 'jobSeeker',
        },
      })),
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/support] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
