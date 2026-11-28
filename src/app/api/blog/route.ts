import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { blogPosts, db, ensureDb, users } from '@/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await ensureDb();
    const limit = Math.min(
      Math.max(Number(new URL(request.url).searchParams.get('limit') ?? 12) || 12, 1),
      50,
    );
    const rows = await db
      .select({ post: blogPosts, author: users })
      .from(blogPosts)
      .innerJoin(users, eq(blogPosts.authorId, users.id))
      .where(eq(blogPosts.status, 'Published'))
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
        status: 'Published',
      })),
    });
  } catch (error) {
    console.error('[api/blog] failed:', error);
    return NextResponse.json({ error: 'Could not load articles.' }, { status: 500 });
  }
}
