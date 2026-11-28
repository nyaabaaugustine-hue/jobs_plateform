'use client';

import { useCallback, useEffect, useState } from 'react';
import BlogPostCard from '@/components/blog-post-card';
import PageHero from '@/components/shared/page-hero';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import type { BlogPost } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Search, Sparkles, TrendingUp, Lightbulb } from 'lucide-react';
import { Input } from '@/components/ui/input';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import Link from 'next/link';
import ClientSideDate from '@/components/shared/client-side-date';
import { NoResults } from '@/components/shared/no-results';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { deriveTags } from '@/lib/blog-meta';

export default function BlogPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const categories = ['All', 'Career', 'Engineering', 'Innovation', 'Leadership'];

  const loadPosts = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const response = await fetch('/api/blog');
      if (!response.ok) throw new Error('Article request failed.');
      const data = (await response.json()) as { items?: BlogPost[] };
      if (!Array.isArray(data.items)) throw new Error('Article response was invalid.');
      setPosts(data.items);
    } catch (error) {
      console.error('[blog] could not load articles:', error);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredPosts = posts.filter((post) => {
    const searchableText = `${post.title} ${post.excerpt}`.toLowerCase();
    const postTopics = deriveTags(`${post.title} ${post.excerpt} ${post.content}`);
    const matchesCategory =
      selectedCategory === 'All' || postTopics.includes(selectedCategory);
    const matchesSearch = !normalizedSearch || searchableText.includes(normalizedSearch);
    return matchesCategory && matchesSearch;
  });
  const featuredPost =
    selectedCategory === 'All' && !normalizedSearch ? filteredPosts[0] : null;
  const visiblePosts = featuredPost
    ? filteredPosts.filter((post) => post.id !== featuredPost.id)
    : filteredPosts;
  const featuredImage = featuredPost
    ? PlaceHolderImages.find((img) => img.id === featuredPost.image)
    : undefined;
  const authorAvatar = featuredPost
    ? PlaceHolderImages.find((img) => img.id === featuredPost.author.avatar)
    : undefined;

  return (
    <div className="min-h-screen bg-background">
      <PageHero
        title="Insights for the Modern Professional"
        subtitle="Exploring the frontiers of engineering, innovation, and career growth in the React ecosystem."
      />

      {/* Innovation Bar */}
      <div className="bg-secondary/30 border-y border-border/50 py-4">
        <div className="container mx-auto max-w-7xl px-6 lg:px-12 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-sm font-black font-headline uppercase tracking-widest text-muted-foreground">
                <span className="flex items-center gap-2 text-gold-ink"><TrendingUp className="h-4 w-4" /> Trending Topics:</span>
                {['Career', 'Engineering', 'Innovation'].map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setSelectedCategory(topic)}
                    className="rounded-full border border-border px-3 py-1 text-xs transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {topic}
                  </button>
                ))}
            </div>
            <div className="relative max-w-xs w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                    aria-label="Search articles"
                    placeholder="Search articles..." 
                    className="pl-9 bg-background border-input rounded-xl"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>
        </div>
      </div>

      <main id="main-content" className="flex-1 py-20">
        <div className="container mx-auto max-w-7xl px-6 lg:px-12">
          <Breadcrumbs />

          {/* Featured Post - Innovative Design */}
          {featuredPost && (
            <section className="mb-20">
                <div className="relative group overflow-hidden rounded-[2.5rem] bg-card text-card-foreground border border-border shadow-xl transition-all duration-500 hover:border-gold/40">
                    <div className="grid grid-cols-1 lg:grid-cols-2">
                        <div className="relative aspect-video lg:aspect-auto overflow-hidden">
                            {featuredImage && (
                                <Image 
                                    src={featuredImage.imageUrl} 
                                    alt={featuredPost.title} 
                                    fill 
                                    className="object-cover transition-transform duration-1000 group-hover:scale-105"
                                    priority
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent" />
                            <div className="absolute top-8 left-8">
                                <span className="bg-gold px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-[0.2em] text-black flex items-center gap-2 shadow-xl">
                                    <Sparkles className="h-3 w-3" /> Featured Post
                                </span>
                            </div>
                        </div>
                        <div className="p-10 lg:p-16 flex flex-col justify-center space-y-6">
                            <h2 className="text-3xl lg:text-5xl font-black font-headline text-foreground !leading-tight tracking-tight hover:text-gold-ink transition-colors">
                                <Link href={`/blog/${featuredPost.slug}`}>{featuredPost.title}</Link>
                            </h2>
                            <p className="text-muted-foreground font-medium leading-relaxed">
                                {featuredPost.excerpt}
                            </p>
                            <div className="flex items-center gap-4 pt-4 border-t border-border">
                                <Avatar className="h-12 w-12 border-2 border-gold/30">
                                    {authorAvatar && <AvatarImage src={authorAvatar.imageUrl} />}
                                    <AvatarFallback>{featuredPost.author.name?.[0] ?? '?'}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <p className="text-foreground font-bold text-sm">{featuredPost.author.name}</p>
                                    <ClientSideDate dateString={featuredPost.date} formatType="long" className="text-xs text-muted-foreground" />
                                </div>
                                <div className="ml-auto">
                                    <Button asChild variant="outline" className="rounded-xl border-border hover:bg-secondary text-foreground font-bold px-8">
                                        <Link href={`/blog/${featuredPost.slug}`}>Read Article</Link>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
          )}

          {/* Categories & Grid */}
          <section className="space-y-12">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b border-border/50 pb-8">
                <div className="flex flex-wrap gap-3" role="group" aria-label="Filter articles by topic">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            type="button"
                            aria-pressed={selectedCategory === cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-6 py-2 rounded-xl text-sm font-bold transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                              selectedCategory === cat
                                ? 'bg-primary text-primary-foreground border-primary shadow-md'
                                : 'bg-secondary text-secondary-foreground border-border hover:bg-secondary/80'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground bg-secondary/50 px-4 py-2 rounded-lg border border-border/50">
                    <Lightbulb className="h-3 w-3 text-gold-ink" /> {filteredPosts.length} {filteredPosts.length === 1 ? 'article' : 'articles'}
                </div>
            </div>

            {isLoading ? (
              <p role="status" className="rounded-xl border border-border bg-card/80 p-6 text-center text-muted-foreground">
                Loading articles…
              </p>
            ) : loadError ? (
              <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
                <p className="text-muted-foreground">Articles couldn’t be loaded right now.</p>
                <Button type="button" variant="outline" className="mt-4" onClick={() => void loadPosts()}>
                  Try again
                </Button>
              </div>
            ) : visiblePosts.length > 0 ? (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                {visiblePosts.map((post, index) => (
                    <div key={post.id} className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: `${index * 100}ms` }}>
                        <BlogPostCard post={post} />
                    </div>
                ))}
              </div>
            ) : posts.length === 0 ? (
              <p className="rounded-xl border border-border bg-card/80 p-6 text-center text-muted-foreground">
                No articles have been published yet.
              </p>
            ) : (
                <NoResults
                  message="No articles match your search. Try another topic or keyword."
                  onReset={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                />
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
