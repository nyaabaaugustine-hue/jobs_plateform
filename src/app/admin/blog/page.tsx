'use client';

import { useCallback, useEffect, useState } from 'react';
import type { BlogPost } from '@/lib/types';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, Check, CheckCircle2, Clock3, Edit, FileText, Loader2, MoreHorizontal, PlusCircle, X, XCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Image from 'next/image';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import ClientSideDate from '@/components/shared/client-side-date';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { NoResults } from '@/components/shared/no-results';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

export default function AdminBlogPage() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [submitting, setSubmitting] = useState(false);

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostExcerpt, setNewPostExcerpt] = useState('');
  const [newPostContent, setNewPostContent] = useState('');

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [editPostTitle, setEditPostTitle] = useState('');
  const [editPostExcerpt, setEditPostExcerpt] = useState('');
  const [editPostContent, setEditPostContent] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const pendingDeletePost = posts.find((post) => post.id === pendingDeleteId);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch('/api/blog?scope=admin', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        items?: BlogPost[];
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load blog posts.');
      setPosts(payload?.items ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load blog posts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch('/api/blog', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: newPostTitle.trim(),
          excerpt: newPostExcerpt.trim(),
          content: newPostContent.trim(),
          status: 'Draft',
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        item?: BlogPost;
      } | null;
      if (!response.ok || !payload?.item) throw new Error(payload?.error ?? 'Could not create post.');

      setPosts((prev) => [payload.item!, ...prev]);
      toast({
        title: 'Draft Created',
        description: `The post "${payload.item.title}" has been saved to Postgres.`,
        variant: 'vibrant',
      });
      setIsCreateDialogOpen(false);
      setNewPostTitle('');
      setNewPostExcerpt('');
      setNewPostContent('');
    } catch (error) {
      toast({
        title: 'Create failed',
        description: error instanceof Error ? error.message : 'Could not create post.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditDialog = (post: BlogPost) => {
    setEditingPost(post);
    setEditPostTitle(post.title);
    setEditPostExcerpt(post.excerpt);
    setEditPostContent(post.content);
    setIsEditDialogOpen(true);
  };

  const handleUpdatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    setSubmitting(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/blog/${editingPost.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: editPostTitle.trim(),
          excerpt: editPostExcerpt.trim(),
          content: editPostContent.trim(),
        }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not update post.');

      setPosts((prev) =>
        prev.map((p) =>
          p.id === editingPost.id
            ? { ...p, title: editPostTitle.trim(), excerpt: editPostExcerpt.trim(), content: editPostContent.trim() }
            : p,
        ),
      );
      toast({
        title: 'Post Updated',
        description: `"${editPostTitle}" has been saved.`,
        variant: 'vibrant',
      });
      setIsEditDialogOpen(false);
      setEditingPost(null);
    } catch (error) {
      toast({
        title: 'Update failed',
        description: error instanceof Error ? error.message : 'Could not update post.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (postId: string, newStatus: BlogPost['status']) => {
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/blog/${postId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!response.ok) throw new Error('Could not update post status.');

      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, status: newStatus } : p)));
      toast({
        title: 'Post Updated',
        description: `Status updated to ${newStatus}.`,
        variant: newStatus === 'Rejected' ? 'destructive' : 'vibrant',
      });
    } catch (error) {
      toast({
        title: 'Status update failed',
        description: error instanceof Error ? error.message : 'Could not update status.',
        variant: 'destructive',
      });
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/blog/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Could not delete post.');

      setPosts((prev) => prev.filter((p) => p.id !== postId));
      toast({ title: 'Post Deleted', variant: 'destructive' });
    } catch (error) {
      toast({
        title: 'Delete failed',
        description: error instanceof Error ? error.message : 'Could not delete post.',
        variant: 'destructive',
      });
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
  };

  const statusMeta = (status: BlogPost['status']) => {
    switch (status) {
      case 'Published':
        return { variant: 'success' as const, Icon: CheckCircle2 };
      case 'Pending Review':
        return { variant: 'warning' as const, Icon: Clock3 };
      case 'Draft':
        return { variant: 'info' as const, Icon: FileText };
      case 'Rejected':
        return { variant: 'destructive' as const, Icon: XCircle };
      default:
        return { variant: 'secondary' as const, Icon: FileText };
    }
  };

  const filteredPosts = posts
    .filter(
      (post) =>
        post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        post.author.name.toLowerCase().includes(searchTerm.toLowerCase()),
    )
    .filter((post) => statusFilter === 'all' || post.status.toLowerCase().replace(/ /g, '-') === statusFilter);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Blog Management</h1>
          <p className="text-sm text-muted-foreground">Manage and publish articles stored in Postgres.</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary">
              <PlusCircle className="mr-2 h-4 w-4" />
              Create New Post
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-2xl">
            <form onSubmit={handleCreatePost}>
              <DialogHeader>
                <DialogTitle>Create New Blog Post</DialogTitle>
                <DialogDescription>Write a new article. It will be saved as a draft.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Post Title</Label>
                  <Input id="title" value={newPostTitle} onChange={(e) => setNewPostTitle(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="excerpt">Excerpt</Label>
                  <Textarea id="excerpt" rows={3} value={newPostExcerpt} onChange={(e) => setNewPostExcerpt(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="content">Content (HTML or text)</Label>
                  <Textarea id="content" rows={8} value={newPostContent} onChange={(e) => setNewPostContent(e.target.value)} required />
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline">Cancel</Button>
                </DialogClose>
                <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save as Draft'}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Articles unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => void loadPosts()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
            <Input
              placeholder="Search by title or author..."
              className="max-w-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="pending-review">Pending Review</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading blog posts...</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredPosts.map((post) => {
              const postImage = PlaceHolderImages.find((img) => img.id === post.image);
              const { variant: statusVariant, Icon: StatusIcon } = statusMeta(post.status);
              return (
                <Card key={post.id} className="flex flex-col overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                  {postImage && (
                    <div className="relative h-48 w-full">
                      <Image src={postImage.imageUrl} alt={post.title} fill className="object-cover" />
                    </div>
                  )}
                  <CardHeader>
                    <div className="flex justify-between items-start gap-2">
                      <CardTitle className="text-lg leading-snug">{post.title}</CardTitle>
                      <Badge variant={statusVariant} className="shrink-0 gap-1">
                        <StatusIcon className="h-3 w-3" aria-hidden="true" />
                        {post.status}
                      </Badge>
                    </div>
                    <CardDescription>
                      By {post.author.name} • <ClientSideDate dateString={post.date} formatType="long" />
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <p className="text-sm text-muted-foreground line-clamp-3">{post.excerpt}</p>
                  </CardContent>
                  <Separator />
                  <CardFooter className="flex justify-between items-center p-3 bg-secondary/30">
                    <Button variant="link" asChild className="p-0 h-auto">
                      <Link href={`/blog/${post.slug}`}>View Post</Link>
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleOpenEditDialog(post)}>
                          <Edit className="mr-2 h-4 w-4" /> Edit
                        </DropdownMenuItem>
                        {post.status !== 'Published' && (
                          <DropdownMenuItem onClick={() => void handleStatusChange(post.id, 'Published')}>
                            <Check className="mr-2 h-4 w-4" /> Publish
                          </DropdownMenuItem>
                        )}
                        {post.status !== 'Rejected' && (
                          <DropdownMenuItem onClick={() => void handleStatusChange(post.id, 'Rejected')}>
                            <X className="mr-2 h-4 w-4" /> Reject
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => setPendingDeleteId(post.id)}>
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          {filteredPosts.length === 0 && (
            <Card>
              <CardContent>
                <NoResults message="No blog posts match these filters." onReset={resetFilters} />
              </CardContent>
            </Card>
          )}
        </>
      )}

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <form onSubmit={handleUpdatePost}>
            <DialogHeader>
              <DialogTitle>Edit Blog Post</DialogTitle>
              <DialogDescription>Update the details for &ldquo;{editingPost?.title}&rdquo;.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-title">Post Title</Label>
                <Input id="edit-title" value={editPostTitle} onChange={(e) => setEditPostTitle(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-excerpt">Excerpt</Label>
                <Textarea id="edit-excerpt" rows={3} value={editPostExcerpt} onChange={(e) => setEditPostExcerpt(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-content">Content</Label>
                <Textarea id="edit-content" rows={8} value={editPostContent} onChange={(e) => setEditPostContent(e.target.value)} required />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save Changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        title={pendingDeletePost ? `Delete "${pendingDeletePost.title}"?` : 'Delete blog post?'}
        description="This permanently removes the post from Postgres."
        confirmLabel="Delete post"
        destructive
        onConfirm={() => {
          if (pendingDeleteId) void handleDeletePost(pendingDeleteId);
        }}
      />
    </div>
  );
}
