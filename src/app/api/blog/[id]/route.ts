import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { blogPosts, db, ensureDb } from '@/db';
import { authErrorResponse, requireAuth } from '@/lib/authz';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Admins may delete any article; authors may delete their own. */
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    const context = await requireAuth(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid article id is required.' }, { status: 400 });
    }
    await ensureDb();

    const [existing] = await db
      .select({ authorId: blogPosts.authorId })
      .from(blogPosts)
      .where(eq(blogPosts.id, params.id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: 'Article not found.' }, { status: 404 });
    }
    if (!context.isAdmin && existing.authorId !== context.user.id) {
      return NextResponse.json({ error: 'You cannot delete this article.' }, { status: 403 });
    }

    const [deleted] = await db
      .delete(blogPosts)
      .where(eq(blogPosts.id, params.id))
      .returning();
    if (!deleted) {
      return NextResponse.json({ error: 'Article not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/blog/[id]] DELETE failed:', error);
    return NextResponse.json(body, { status });
  }
}
