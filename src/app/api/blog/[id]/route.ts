import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { blogPosts, db, ensureDb } from '@/db';
import { authErrorResponse, requireAdmin, requireAuth } from '@/lib/authz';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const blogUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  excerpt: z.string().trim().max(500).optional(),
  content: z.string().trim().min(10).max(50000).optional(),
  image: z.string().trim().max(500).optional(),
  status: z.enum(['Published', 'Draft', 'Pending Review', 'Rejected']).optional(),
});

export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    await requireAdmin(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid article id is required.' }, { status: 400 });
    }
    await ensureDb();

    const body = await request.json().catch(() => null);
    const parsed = blogUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the article fields and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const [existing] = await db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.id, params.id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: 'Article not found.' }, { status: 404 });
    }

    const updates: Partial<typeof blogPosts.$inferInsert> = { updatedAt: new Date() };
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.excerpt !== undefined) updates.excerpt = parsed.data.excerpt || null;
    if (parsed.data.content !== undefined) updates.content = parsed.data.content;
    if (parsed.data.image !== undefined) updates.image = parsed.data.image || null;
    if (parsed.data.status !== undefined) {
      updates.status = parsed.data.status;
      if (parsed.data.status === 'Published' && !existing.publishedAt) {
        updates.publishedAt = new Date();
      }
    }

    const [updated] = await db
      .update(blogPosts)
      .set(updates)
      .where(eq(blogPosts.id, params.id))
      .returning();

    return NextResponse.json({ item: updated });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/blog/[id]] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    // Admins can delete any article; authors can delete their own drafts.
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
