import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { blogPosts, db, ensureDb, users } from '@/db';
import { authErrorResponse, requireAuth } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const isMineScope = searchParams.get('scope') === 'mine';
    const authorId = isMineScope ? (await requireAuth(request)).user.id : undefined;

    await ensureDb();
    const limit = Math.min(
      Math.max(Number(searchParams.get('limit') ?? (isMineScope ? 50 : 12)) || 12, 1),
      100,
    );
    const rows = await db
      .select({ post: blogPosts, author: users })
      .from(blogPosts)
      .innerJoin(users, eq(blogPosts.authorId, users.id))
      .where(isMineScope ? eq(blogPosts.authorId, authorId ?? '') : eq(blogPosts.status, 'Published'))
      .orderBy(desc(blogPosts.publishedAt))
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
          id: author.id,
          name: author.name,
          email: author.email,
          avatar: author.avatar ?? '',
          role: author.role,
        },
        status: isMineScope ? post.status : 'Published',
      })),
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/blog] failed:', error);
    return NextResponse.json(body, { status });
  }
}
