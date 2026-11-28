'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Archive, Briefcase, CircleAlert, Loader2, Pencil, Plus, Search, Users } from 'lucide-react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

type EmployerJob = {
  id: string;
  title: string;
  company: { name: string };
  location: string;
  type: string;
  status: 'draft' | 'active' | 'closed' | 'archived';
  postedDate: string;
  applicantCount: number;
};

export default function EmployerJobsPage() {
  const { toast } = useToast();
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [pendingArchive, setPendingArchive] = useState<EmployerJob | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setIsLoading(true);
      setLoadError('');
      try {
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('Your sign-in session could not be verified. Sign in again.');
        const response = await fetch('/api/employer/jobs', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const result = await response.json().catch(() => null) as {
          error?: string;
          items?: EmployerJob[];
        } | null;
        if (!response.ok) throw new Error(result?.error ?? 'Could not load your job listings.');
        if (!cancelled) setJobs(result?.items ?? []);
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Could not load your job listings.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [reloadKey]);

  const visibleJobs = useMemo(() => jobs.filter((job) => {
    const matchesSearch = `${job.title} ${job.company.name}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchesSearch && (statusFilter === 'all' || job.status === statusFilter);
  }), [jobs, search, statusFilter]);
  const activeCount = jobs.filter((job) => job.status === 'active').length;
  const applicantsCount = jobs.reduce((total, job) => total + job.applicantCount, 0);

  const handleArchive = useCallback(async () => {
    if (!pendingArchive) return;
    setIsArchiving(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified. Sign in again.');
      const response = await fetch(`/api/jobs/${encodeURIComponent(pendingArchive.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not archive this listing.');

      setJobs((current) => current.map((job) =>
        job.id === pendingArchive.id ? { ...job, status: 'archived' } : job,
      ));
      toast({
        title: 'Listing archived',
        description: 'It is no longer public. Its application history is retained.',
        variant: 'vibrant',
      });
      setPendingArchive(null);
    } catch (error) {
      toast({
        title: 'Could not archive listing',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsArchiving(false);
    }
  }, [pendingArchive, toast]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-headline text-3xl font-bold">My job listings</h1>
          <p className="mt-1 text-muted-foreground">Manage listings attached to your company.</p>
        </div>
        <Button asChild><Link href="/employer/jobs/new"><Plus className="mr-2 h-4 w-4" aria-hidden="true" />Post a job</Link></Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">Published listings</p><p className="mt-1 text-2xl font-semibold">{isLoading ? '—' : activeCount}</p></div><Briefcase className="h-5 w-5 text-muted-foreground" aria-hidden="true" /></CardContent></Card>
        <Card><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">Applications received</p><p className="mt-1 text-2xl font-semibold">{isLoading ? '—' : applicantsCount}</p></div><Users className="h-5 w-5 text-muted-foreground" aria-hidden="true" /></CardContent></Card>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or company" aria-label="Search your job listings" className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-48" aria-label="Filter listings by status"><SelectValue /></SelectTrigger>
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
      ) : !loadError && visibleJobs.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center py-14 text-center">
          <Briefcase className="h-9 w-9 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold">{jobs.length ? 'No matching listings' : 'No listings yet'}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {jobs.length ? 'Try another search or status filter.' : 'Create a listing to start receiving applications.'}
          </p>
          {!jobs.length && <Button asChild className="mt-4"><Link href="/employer/jobs/new">Create a listing</Link></Button>}
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {visibleJobs.map((job) => (
            <Card key={job.id}>
              <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold">{job.title}</h2>
                    <Badge variant={job.status === 'active' ? 'success' : job.status === 'archived' ? 'secondary' : 'outline'}>{job.status}</Badge>
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{job.company.name} · {job.location} · {job.type}</p>
                  <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" /> {job.applicantCount} applicants
                    <span className="px-1">·</span>
                    Posted {formatDistanceToNow(new Date(job.postedDate), { addSuffix: true })}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/employer/jobs/${encodeURIComponent(job.id)}/edit`}><Pencil className="mr-2 h-4 w-4" aria-hidden="true" />Edit</Link>
                  </Button>
                  {job.status !== 'archived' && (
                    <Button variant="outline" size="sm" onClick={() => setPendingArchive(job)}>
                      <Archive className="mr-2 h-4 w-4" aria-hidden="true" />Archive
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        onOpenChange={(open) => { if (!open && !isArchiving) setPendingArchive(null); }}
        title="Archive this listing?"
        description="It will be removed from public search while its application history is preserved."
        confirmLabel={isArchiving ? 'Archiving…' : 'Archive listing'}
        onConfirm={handleArchive}
      />
    </div>
  );
}
