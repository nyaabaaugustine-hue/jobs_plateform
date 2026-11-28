'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Archive, Briefcase, ChevronLeft, ChevronRight, CircleAlert, Loader2, Pencil, Plus, Search, Users } from 'lucide-react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useToast } from '@/hooks/use-toast';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

type AdminJob = {
  id: string;
  title: string;
  company: { id: string; name: string };
  location: string;
  type: string;
  status: 'draft' | 'active' | 'closed' | 'archived';
  postedDate: string;
  applicantCount: number;
};

const PAGE_SIZE = 20;

export default function AdminJobsPage() {
  const { toast } = useToast();
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<AdminJob | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const debouncedSearch = useDebouncedValue(search);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setIsLoading(true);
      setLoadError('');
      try {
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('Your sign-in session could not be verified. Sign in again.');

        const params = new URLSearchParams({
          limit: String(PAGE_SIZE),
          offset: String(page * PAGE_SIZE),
        });
        if (debouncedSearch) params.set('q', debouncedSearch);
        if (statusFilter !== 'all') params.set('status', statusFilter);
        const response = await fetch(`/api/admin/jobs?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const result = await response.json().catch(() => null) as {
          error?: string;
          items?: AdminJob[];
          total?: number;
        } | null;
        if (!response.ok) throw new Error(result?.error ?? 'Could not load job listings.');
        if (!cancelled) {
          setJobs(result?.items ?? []);
          setTotal(result?.total ?? 0);
        }
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Could not load job listings.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [debouncedSearch, page, reloadKey, statusFilter]);

  const handleDelete = useCallback(async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified. Sign in again.');

      const response = await fetch(`/api/admin/jobs/${encodeURIComponent(pendingDelete.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not archive this listing.');

      setReloadKey((key) => key + 1);
      toast({
        title: 'Listing archived',
        description: 'It is no longer public. Its application history is retained.',
        variant: 'vibrant',
      });
      setPendingDelete(null);
    } catch (error) {
      toast({
        title: 'Could not archive listing',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  }, [pendingDelete, toast]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-headline text-3xl font-bold">Job management</h1>
          <p className="mt-1 text-muted-foreground">Create, edit, publish, and archive platform listings.</p>
        </div>
        <Button asChild>
          <Link href="/admin/jobs/new"><Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Create job listing</Link>
        </Button>
      </header>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title or company"
              aria-label="Search job listings"
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-48" aria-label="Filter job listings by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Published</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {loadError && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm"><CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />{loadError}</p>
          <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>Retry</Button>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index}><CardContent className="space-y-4 p-5"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-10 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : !loadError && jobs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <Briefcase className="h-9 w-9 text-muted-foreground" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold">{search || statusFilter !== 'all' ? 'No matching listings' : 'No job listings yet'}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {search || statusFilter !== 'all' ? 'Try another search or status filter.' : 'Create the first listing for a company.'}
            </p>
            {!search && statusFilter === 'all' && (
              <Button asChild className="mt-4"><Link href="/admin/jobs/new">Create a listing</Link></Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Card key={job.id}>
              <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold">{job.title}</h2>
                    <Badge variant={job.status === 'active' ? 'success' : job.status === 'archived' ? 'secondary' : 'outline'}>
                      {job.status}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {job.company.name} · {job.location} · {job.type}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>Posted {formatDistanceToNow(new Date(job.postedDate), { addSuffix: true })}</span>
                    <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" />{job.applicantCount} applicants</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/jobs/${encodeURIComponent(job.id)}/edit`}><Pencil className="mr-2 h-4 w-4" aria-hidden="true" />Edit</Link>
                  </Button>
                  {job.status !== 'archived' && (
                    <Button variant="outline" size="sm" onClick={() => setPendingDelete(job)}>
                      <Archive className="mr-2 h-4 w-4" aria-hidden="true" />Delete
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!loadError && total > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" aria-label="Previous page" disabled={page === 0 || isLoading} onClick={() => setPage((current) => current - 1)}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button variant="outline" size="icon" aria-label="Next page" disabled={page + 1 >= pageCount || isLoading} onClick={() => setPage((current) => current + 1)}>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => { if (!open && !isDeleting) setPendingDelete(null); }}
        title="Delete this job listing?"
        description="The listing will be archived and removed from public search. Existing applications and their history are retained."
        confirmLabel={isDeleting ? 'Archiving…' : 'Delete listing'}
        onConfirm={handleDelete}
      />
    </div>
  );
}
