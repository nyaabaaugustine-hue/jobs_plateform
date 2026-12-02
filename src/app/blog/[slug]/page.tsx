import type { Metadata } from 'next';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { notFound } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { CalendarDays, Clock } from 'lucide-react';
import RelatedPosts from '@/components/related-posts';
import SocialShareButtons from '@/components/shared/social-share-buttons';
import ClientSideDate from '@/components/shared/client-side-date';
import { sanitizePostHtml } from '@/lib/sanitize';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { and, desc, eq, ne } from 'drizzle-orm';
import { blogPosts, db, ensureDb, users } from '@/db';
import type { BlogPost } from '@/lib/types';
import { deriveTags, estimateReadTime } from '@/lib/blog-meta';

interface BlogPostPageProps {
  // Next 15: `params` is a Promise.
  params: Promise<{ slug: string }>;
}

/** Posts carry their own title/excerpt so shared links describe the article. */
export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  try {
    await ensureDb();
    const { slug } = await params;
    const [row] = await db
      .select({ title: blogPosts.title, excerpt: blogPosts.excerpt, image: blogPosts.image })
      .from(blogPosts)
      .where(and(eq(blogPosts.slug, slug), eq(blogPosts.status, 'Published')))
      .limit(1);

    if (!row) return { title: 'Blog post' };

    return {
      title: row.title,
      description: row.excerpt ?? undefined,
      openGraph: {
        type: 'article',
        siteName: 'Chapel Hill',
        title: row.title,
        description: row.excerpt ?? undefined,
        // Posts without artwork still share the branded card instead of a
        // bare link, because this object replaces the layout's openGraph.
        images: [
          row.image
            ? { url: row.image, alt: row.title }
            : {
                url: '/og-image.png',
                width: 1200,
                height: 630,
                type: 'image/png',
                alt: 'Chapel Hill - Managers & Consulting',
              },
        ],
      },
    };
  } catch {
    return { title: 'Blog post' };
  }
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  await ensureDb();
  const [postRow] = await db
    .select({ post: blogPosts, author: users })
    .from(blogPosts)
    .innerJoin(users, eq(blogPosts.authorId, users.id))
    .where(and(eq(blogPosts.slug, slug), eq(blogPosts.status, 'Published')))
    .limit(1);

  if (!postRow) {
    notFound();
  }

  const postData: BlogPost = {
    id: postRow.post.id,
    slug: postRow.post.slug,
    title: postRow.post.title,
    content: postRow.post.content,
    excerpt: postRow.post.excerpt ?? '',
    image: postRow.post.image ?? 'latest-news-bg',
    date: (postRow.post.publishedAt ?? postRow.post.createdAt).toISOString(),
    author: {
      id: postRow.author.id,
      name: postRow.author.name,
      email: postRow.author.email,
      avatar: postRow.author.avatar ?? '',
      role: postRow.author.role,
    },
    status: 'Published',
  };
  
  const postImage = PlaceHolderImages.find((img) => img.id === postData.image);
  const authorAvatar = PlaceHolderImages.find((img) => img.id === postData.author.avatar);

  const post = postData;
  const sanitizedContent = sanitizePostHtml(post.content);

  // Related posts must be real, published rows: the old hardcoded demo slugs
  // linked to articles that do not exist and landed on the 404 page.
  const relatedRows = await db
    .select()
    .from(blogPosts)
    .where(and(eq(blogPosts.status, 'Published'), ne(blogPosts.id, postRow.post.id)))
    .orderBy(desc(blogPosts.publishedAt))
    .limit(3);

  const relatedPosts: BlogPost[] = relatedRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    content: row.content,
    excerpt: row.excerpt ?? '',
    image: row.image ?? 'latest-news-bg',
    date: (row.publishedAt ?? row.createdAt).toISOString(),
    author: post.author,
    status: 'Published',
  }));
  
  const readingTime = estimateReadTime(post.content);
  // No tag column exists, so derive topics from the article's own text.
  const tags = deriveTags(`${post.title} ${post.excerpt} ${post.content}`);

  return (
      <main id="main-content" className="flex-1 py-16 md:py-24">
        <div className="container mx-auto px-4 md:px-6">
           <Breadcrumbs labels={{ [slug]: post.title }} />
           <header className="mb-8 text-center">
              {tags.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 mb-4">
                  {tags.map(tag => (
                    <Badge key={tag} variant="secondary" className="bg-primary/10 text-primary">{tag}</Badge>
                  ))}
                </div>
              )}
              <h1 className="font-headline text-4xl md:text-5xl font-bold mt-4">{post.title}</h1>
              <p className="mt-4 max-w-3xl mx-auto text-lg text-muted-foreground">{post.excerpt}</p>
            </header>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
            <article className="lg:col-span-2">
                {postImage && (
                <Image
                    src={postImage.imageUrl}
                    alt={post.title}
                    width={1200}
                    height={600}
                    className="w-full object-cover rounded-lg aspect-video mb-8 shadow-lg"
                    data-ai-hint={postImage.imageHint}
                    priority
                    sizes="(max-width: 768px) 100vw, 800px"
                />
                )}
                <div 
                    className="prose prose-lg dark:prose-invert max-w-none mx-auto"
                    dangerouslySetInnerHTML={{ __html: sanitizedContent }}
                />
            </article>

            <aside className="lg:sticky lg:top-24 self-start space-y-6">
                <Card>
                    <CardContent className="p-6">
                        <div className="flex items-center gap-4">
                            <Avatar className="h-16 w-16">
                            {authorAvatar && <AvatarImage src={authorAvatar.imageUrl} alt={post.author.name} />}
                            <AvatarFallback>{post.author.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                            </Avatar>
                            <div>
                                <p className="font-bold text-lg">{post.author.name}</p>
                                <p className="text-sm text-muted-foreground">{post.author.role}</p>
                            </div>
                        </div>
                        <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                            <div className="flex items-center gap-2">
                                <CalendarDays className="h-4 w-4"/>
                                <span>Published on <ClientSideDate dateString={post.date} formatType="long" /></span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4" />
                                <span>{readingTime} min read</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardContent className="p-6">
                        <SocialShareButtons title={post.title} description={post.excerpt} />
                    </CardContent>
                </Card>
                <Card>
                     <CardContent className="p-6">
                        <RelatedPosts posts={relatedPosts} />
                    </CardContent>
                </Card>
            </aside>
          </div>
        </div>
      </main>
  );
}
