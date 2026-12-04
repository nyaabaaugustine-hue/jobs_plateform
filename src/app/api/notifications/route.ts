import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDb, notifications } from '@/db';
import { authErrorResponse, requireAuth } from '@/lib/authz';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The signed-in user's notification inbox.
 *
 * GET  → latest notifications + totals (drives the inbox page and menu badge).
 * PATCH → mark rows read (by id, or every unread row with `{"all": true}`).
 *
 * Every query is scoped to the caller's own user id — there is no way to read
 * or mutate another user's rows, so no IDOR surface exists here.
 */

export async function GET(request: Request) {
  try {
    const context = await requireAuth(request);
    await ensureDb();

    const searchParams = new URL(request.url).searchParams;
    const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 30, 1), 100);
    const offset = Math.max(Number(searchParams.get('offset')) || 0, 0);

    const mine = eq(notifications.userId, context.user.id);
    const [items, totalRow, unreadRow] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(mine)
        .orderBy(desc(notifications.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(notifications).where(mine),
      db
        .select({ total: count() })
        .from(notifications)
        .where(and(mine, isNull(notifications.readAt))),
    ]);

    return NextResponse.json({
      items,
      total: totalRow[0]?.total ?? 0,
      unread: unreadRow[0]?.total ?? 0,
      limit,
      offset,
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/notifications] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await requireAuth(request);
    await ensureDb();

    const body = (await request.json().catch(() => null)) as {
      all?: unknown;
      ids?: unknown;
    } | null;
    const all = body?.all === true;
    const ids = Array.isArray(body?.ids) ? body.ids.filter(isUuid) : [];
    if (!all && ids.length === 0) {
      return NextResponse.json(
        { error: 'Provide ids to mark, or {"all": true}.' },
        { status: 400 },
      );
    }

    const conditions = [eq(notifications.userId, context.user.id), isNull(notifications.readAt)];
    if (!all) conditions.push(inArray(notifications.id, ids));

    const updated = await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(...conditions))
      .returning();

    return NextResponse.json({ updated: updated.length });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/notifications] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}
