'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { format } from 'date-fns';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileText,
  MoreHorizontal,
  PlusCircle,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { NoResults } from '@/components/shared/no-results';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import type { BlogPost } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useToast } from '@/hooks/use-toast';

export default function UserPostsPage() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified. Please sign in again.');

      const response = await fetch('/api/blog?scope=mine', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error('Your session has expired. Please sign in again.');
        }
        throw new Error('Your posts could not be loaded. Please try again.');
      }
      const data = await response.json();
      setPosts(data.items ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load your posts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleDelete = async (postId: string) => {
    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      const response = await fetch(`/api/blog/${postId}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) throw new Error('Delete failed');
      setPosts((previous) => previous.filter((post) => post.id !== postId));
      toast({
        title: 'Post Deleted',
        description: 'Your blog post has been deleted.',
        variant: 'destructive',
      });
    } catch {
      toast({
        title: 'Delete failed',
        description: 'We could not delete that post. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const pendingDeletePost = posts.find((post) => post.id === pendingDeleteId);

  const handleSubmitForReview = (title: string) => {
    toast({
      title: 'Post Submitted',
      description: `"${title}" has been submitted for admin review.`,
      variant: 'vibrant',
    });
  };

  const statusBadges: Record<
    BlogPost['status'],
    { variant: 'success' | 'info' | 'warning' | 'danger'; Icon: typeof CheckCircle2 }
  > = {
    Published: { variant: 'success', Icon: CheckCircle2 },
    'Pending Review': { variant: 'info', Icon: Clock3 },
    Draft: { variant: 'warning', Icon: FileText },
    Rejected: { variant: 'danger', Icon: XCircle },
  };

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">My Blog Posts</h1>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Posts unavailable</AlertTitle>
          <AlertDescription className="flex items-center gap-3">
            {error}
            <Button variant="outline" size="sm" onClick={() => void loadPosts()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">My Blog Posts</h1>
          <p className="text-muted-foreground">Create and manage your articles.</p>
        </div>
        <Button asChild className="bg-primary">
          <Link href="/dashboard/posts/new">
            <PlusCircle className="mr-2 h-4 w-4" />
            Create New Post
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-80 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => {
              const postImage = PlaceHolderImages.find((img) => img.id === post.image);
              const badge = statusBadges[post.status] ?? statusBadges.Draft;
              return (
                <Card
                  key={post.id}
                  className="flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-elev-3"
                >
                  {postImage && (
                    <Link href={`/blog/${post.slug}`}>
                      <Image
                        src={postImage.imageUrl}
                        alt={post.title}
                        width={400}
                        height={250}
                        className="aspect-video w-full rounded-t-lg object-cover"
                        data-ai-hint={postImage.imageHint}
                      />
                    </Link>
                  )}
                  <CardHeader>
                    <CardTitle className="text-lg leading-tight hover:text-primary transition-colors">
                      <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                    </CardTitle>
                    <CardDescription className="pt-1 text-xs">
                      Created on {format(new Date(post.date), 'MMMM dd, yyyy')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-grow space-y-3 pt-0">
                    <p className="line-clamp-3 text-sm text-muted-foreground">{post.excerpt}</p>
                  </CardContent>
                  <Separator />
                  <CardFooter className="flex items-center justify-between p-4">
                    <Badge variant={badge.variant} className="font-medium">
                      <badge.Icon className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      {post.status}
                    </Badge>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/blog/${post.slug}`}>View Post</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => toast({ title: 'Feature not implemented' })}
                        >
                          Edit Post
                        </DropdownMenuItem>
                        {post.status === 'Draft' && (
                          <DropdownMenuItem onClick={() => handleSubmitForReview(post.title)}>
                            Submit for Review
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => setPendingDeleteId(post.id)}
                        >
                          Delete Post
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          {posts.length === 0 && (
            <NoResults
              title="No posts yet"
              message="You haven't created any posts yet."
              actionLabel="Create a post"
              actionHref="/dashboard/posts/new"
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeletePost)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        title={`Delete "${pendingDeletePost?.title ?? 'post'}"?`}
        description="The post will be permanently removed. This action cannot be undone."
        confirmLabel="Delete post"
        onConfirm={() => {
          if (pendingDeleteId) void handleDelete(pendingDeleteId);
          setPendingDeleteId(null);
        }}
      />
    </div>
  );
}
