'use client';

import { useState } from 'react';
import Link from 'next/link';
import { DUMMY_BLOG_POSTS, DUMMY_USERS } from '@/lib/data';
import type { BlogPost } from '@/lib/types';
import { Card, CardContent, CardHeader, CardFooter, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { CheckCircle2, Clock3, FileText, MoreHorizontal, PlusCircle, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { NoResults } from '@/components/shared/no-results';

export default function UserPostsPage() {
  const { toast } = useToast();
  // For demo, assuming current user is the first user in DUMMY_USERS
  const currentUser = DUMMY_USERS[0];
  const [posts, setPosts] = useState<BlogPost[]>(
    DUMMY_BLOG_POSTS.filter(post => post.author.id === currentUser.id)
  );
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const pendingDeletePost = posts.find(post => post.id === pendingDeleteId);

  const handleDelete = (postId: string) => {
    setPosts(prev => prev.filter(p => p.id !== postId));
    toast({
        title: "Post Deleted",
        description: "Your blog post has been deleted.",
        variant: 'destructive'
    });
  };

  const handleSubmitForReview = (title: string) => {
    toast({
        title: "Post Submitted",
        description: `"${title}" has been submitted for admin review.`,
        variant: 'vibrant'
    });
  };

  const statusBadges: Record<BlogPost['status'], { variant: 'success' | 'info' | 'warning' | 'danger'; Icon: typeof CheckCircle2 }> = {
    Published: { variant: 'success', Icon: CheckCircle2 },
    'Pending Review': { variant: 'info', Icon: Clock3 },
    Draft: { variant: 'warning', Icon: FileText },
    Rejected: { variant: 'danger', Icon: XCircle },
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-3xl font-bold">My Blog Posts</h1>
          <p className="text-muted-foreground">Create and manage your articles.</p>
        </div>
        <Button asChild className="bg-primary">
          <Link href="/dashboard/posts/new">
            <PlusCircle className="mr-2 h-4 w-4" />
            Create New Post
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {posts.map((post) => {
          const postImage = PlaceHolderImages.find((img) => img.id === post.image);
          return (
            <Card key={post.id} className="flex flex-col transition-all duration-300 hover:shadow-elev-3 hover:-translate-y-1">
              {postImage && (
                <Link href={`/blog/${post.slug}`}>
                  <Image
                    src={postImage.imageUrl}
                    alt={post.title}
                    width={400}
                    height={250}
                    className="w-full object-cover aspect-video rounded-t-lg"
                    data-ai-hint={postImage.imageHint}
                  />
                </Link>
              )}
              <CardHeader>
                  <CardTitle className="text-lg leading-tight hover:text-primary transition-colors">
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </CardTitle>
                  <CardDescription className="text-xs pt-1">
                    Created on {format(new Date(post.date), 'MMMM dd, yyyy')}
                  </CardDescription>
              </CardHeader>
              <CardContent className="flex-grow space-y-3 pt-0">
                <p className="text-sm text-muted-foreground line-clamp-3">{post.excerpt}</p>
              </CardContent>
              <Separator />
              <CardFooter className="p-4 flex justify-between items-center">
                  <Badge variant={statusBadges[post.status].variant} className="font-medium">
                    {(() => { const Icon = statusBadges[post.status].Icon; return <Icon className="mr-1 h-3.5 w-3.5" aria-hidden="true" />; })()}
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
                      <DropdownMenuItem asChild><Link href={`/blog/${post.slug}`}>View Post</Link></DropdownMenuItem>
                      <DropdownMenuItem onClick={() => toast({ title: "Feature not implemented" })}>Edit Post</DropdownMenuItem>
                       {post.status === 'Draft' && <DropdownMenuItem onClick={() => handleSubmitForReview(post.title)}>Submit for Review</DropdownMenuItem>}
                       <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onClick={() => setPendingDeleteId(post.id)}>Delete Post</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
              </CardFooter>
            </Card>
          )})}
        </div>

        {posts.length === 0 && (
            <NoResults
              title="No posts yet"
              message="You haven't created any posts yet."
              actionLabel="Create a post"
              actionHref="/dashboard/posts/new"
            />
        )}

      <ConfirmDialog
        open={Boolean(pendingDeletePost)}
        onOpenChange={(open) => { if (!open) setPendingDeleteId(null); }}
        title={`Delete "${pendingDeletePost?.title ?? 'post'}"?`}
        description="The post will be permanently removed. This action cannot be undone."
        confirmLabel="Delete post"
        onConfirm={() => {
          if (pendingDeleteId) handleDelete(pendingDeleteId);
          setPendingDeleteId(null);
        }}
      />
    </div>
  );
}
