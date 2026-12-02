'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import Link from 'next/link';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Heart, MapPin, Trash2, FolderPlus } from 'lucide-react';

type SavedJob = {
  jobId: string;
  savedAt: string;
  title: string;
  slug: string;
  location: string;
  type: string;
  salaryRange: string;
  company: { id: string; name: string; logo: string };
};

const FOLDERS_KEY = 'chapel-hill-saved-job-folders';

function loadFolderMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(FOLDERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveFolderMap(map: Record<string, string>) {
  try {
    window.localStorage.setItem(FOLDERS_KEY, JSON.stringify(map));
  } catch {
    // Storage may be disabled; folders fall back to "All".
  }
}

export default function SavedJobsPage() {
  const [jobs, setJobs] = useState<SavedJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [folderMap, setFolderMap] = useState<Record<string, string>>({});
  const [newFolder, setNewFolder] = useState('');
  const [folders, setFolders] = useState<string[]>(['All']);

  useEffect(() => {
    setFolderMap(loadFolderMap());
  }, []);

  useEffect(() => {
    const set = new Set<string>(['All']);
    Object.values(folderMap).forEach((folder) => set.add(folder));
    setFolders(Array.from(set));
  }, [folderMap]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      setLoadError('');
      try {
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) {
          if (!cancelled) setLoadError('Your sign-in session could not be verified. Sign in again or retry.');
          return;
        }
        const response = await fetch('/api/saved-jobs', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { error?: string } | null;
          if (!cancelled) setLoadError(data?.error ?? 'We could not load your saved jobs. Please try again.');
          return;
        }
        const data = (await response.json()) as { items?: SavedJob[] };
        if (!cancelled) setJobs(data.items ?? []);
      } catch {
        if (!cancelled) setLoadError('We could not load your saved jobs. Check your connection and try again.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  const unsave = useCallback(async (jobId: string) => {
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) return;
      await fetch(`/api/saved-jobs?jobId=${encodeURIComponent(jobId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setJobs((current) => current.filter((job) => job.jobId !== jobId));
    } catch {
      // Best-effort; reload on next visit.
    }
  }, []);

  const assignFolder = (jobId: string, folder: string) => {
    const next = { ...folderMap };
    if (folder === 'All') delete next[jobId];
    else next[jobId] = folder;
    setFolderMap(next);
    saveFolderMap(next);
  };

  const createFolder = () => {
    const name = newFolder.trim();
    if (!name || folders.includes(name)) return;
    setFolders((current) => [...current, name]);
    setNewFolder('');
  };

  const filtered = useMemo(() => {
    if (folderFilter === 'all') return jobs;
    return jobs.filter((job) => (folderMap[job.jobId] ?? 'All') === folderFilter);
  }, [jobs, folderFilter, folderMap]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <DashboardPageHeader title="Saved jobs" description="Jobs you saved for later." />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="p-4">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="mt-2 h-4 w-1/2" />
              <Skeleton className="mt-4 h-4 w-2/3" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-4">
        <DashboardPageHeader title="Saved jobs" description="Jobs you saved for later." />
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <p className="font-semibold">Saved jobs couldn&apos;t be loaded</p>
          <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
          <Button className="mt-4" onClick={() => setLoadAttempt((value) => value + 1)}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Saved jobs"
        description="Jobs you saved for later, grouped into folders."
        actions={
          <Button asChild>
            <Link href="/jobs">Find jobs</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select value={folderFilter} onValueChange={setFolderFilter}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter by folder">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {folders.map((folder) => (
              <SelectItem key={folder} value={folder}>{folder}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Input
            value={newFolder}
            onChange={(event) => setNewFolder(event.target.value)}
            placeholder="New folder name"
            className="w-40"
            aria-label="New folder name"
          />
          <Button type="button" variant="outline" size="sm" onClick={createFolder}>
            <FolderPlus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Create
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Heart className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium">{jobs.length === 0 ? 'No saved jobs yet' : 'No jobs in this folder'}</p>
            <p className="max-w-md text-sm text-muted-foreground">
              {jobs.length === 0
                ? 'Tap the heart on any job card to save it for later.'
                : 'Move jobs into this folder or pick another one.'}
            </p>
            {jobs.length === 0 && (
              <Button asChild size="sm" className="mt-2">
                <Link href="/jobs">Browse jobs</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((job) => (
            <Card key={job.jobId} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/jobs/${job.jobId}`} className="font-semibold hover:text-primary hover:underline">
                    {job.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">{job.company.name}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => void unsave(job.jobId)}
                  aria-label="Remove from saved jobs"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {job.location}
                </span>
                <Badge variant="secondary" className="text-[11px]">{job.type}</Badge>
                {job.salaryRange && <span>{job.salaryRange}</span>}
              </div>
              <div className="flex items-center justify-between gap-2">
                <Select
                  value={folderMap[job.jobId] ?? 'All'}
                  onValueChange={(value) => assignFolder(job.jobId, value)}
                >
                  <SelectTrigger className="h-8 w-32 text-xs" aria-label="Folder">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {folders.map((folder) => (
                      <SelectItem key={folder} value={folder}>{folder}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-[11px] text-muted-foreground">
                  Saved {new Date(job.savedAt).toLocaleDateString()}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {jobs.length} saved job{jobs.length === 1 ? '' : 's'}
      </p>
    </div>
  );
}
