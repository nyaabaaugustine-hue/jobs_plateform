import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { blogPosts, db, ensureDb, users } from '@/db';
import { authErrorResponse, requireAdmin, requireAuth } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const blogCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  excerpt: z.string().trim().max(500).optional().default(''),
  content: z.string().trim().min(10).max(50000),
  image: z.string().trim().max(500).optional().default('blog-post-1'),
  status: z.enum(['Published', 'Draft', 'Pending Review', 'Rejected']).optional().default('Draft'),
});

function blogSlug(title: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);
  return `${base || 'post'}-${randomUUID().slice(0, 6)}`;
}

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const scope = searchParams.get('scope');
    const isAdminScope = scope === 'admin';
    const isMineScope = scope === 'mine';

    let authorId: string | undefined;
    if (isAdminScope) {
      await requireAdmin(request);
    } else if (isMineScope) {
      authorId = (await requireAuth(request)).user.id;
    }
    await ensureDb();

    const limit = Math.min(
      Math.max(Number(searchParams.get('limit') ?? (isAdminScope || isMineScope ? 50 : 12)) || 12, 1),
      100,
    );

    const rows = await db
      .select({ post: blogPosts, author: users })
      .from(blogPosts)
      .leftJoin(users, eq(blogPosts.authorId, users.id))
      .where(
        isAdminScope
          ? undefined
          : isMineScope
            ? eq(blogPosts.authorId, authorId ?? '')
            : eq(blogPosts.status, 'Published'),
      )
      .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.createdAt))
      .limit(limit);

    return NextResponse.json({
      items: rows.map(({ post, author }) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        content: post.content,
        excerpt: post.excerpt ?? '',
        image: post.image ?? 'latest-news-bg',
        date: (post.publishedAt ?? post.createdAt).toISOString(),
        author: {
          id: author?.id ?? '',
          name: author?.name ?? 'Chapel Hill Editorial',
          email: author?.email ?? '',
          avatar: author?.avatar ?? '',
          role: author?.role ?? 'admin',
        },
        status: post.status,
      })),
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/blog] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireAdmin(request);
    await ensureDb();

    const body = await request.json().catch(() => null);
    const parsed = blogCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the article fields and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const now = new Date();
    const [created] = await db
      .insert(blogPosts)
      .values({
        title: parsed.data.title,
        slug: blogSlug(parsed.data.title),
        excerpt: parsed.data.excerpt || null,
        content: parsed.data.content,
        image: parsed.data.image || 'blog-post-1',
        authorId: context.user.id,
        status: parsed.data.status,
        publishedAt: parsed.data.status === 'Published' ? now : null,
      })
      .returning();

    return NextResponse.json(
      {
        item: {
          id: created.id,
          slug: created.slug,
          title: created.title,
          content: created.content,
          excerpt: created.excerpt ?? '',
          image: created.image ?? 'blog-post-1',
          date: (created.publishedAt ?? created.createdAt).toISOString(),
          author: {
            id: context.user.id,
            name: context.user.name,
            email: context.user.email,
            avatar: context.user.avatar ?? '',
            role: context.user.role,
          },
          status: created.status,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/blog] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}
