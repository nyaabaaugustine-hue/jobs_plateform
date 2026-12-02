'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import type { Job } from '@/lib/types';
import ModerationCard from '@/app/admin/components/moderation-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertCircle, Building, Loader2, ShieldCheck, ShieldQuestion, ShieldX, FileSearch } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { NoResults } from '@/components/shared/no-results';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';

type DbJobStatus = 'draft' | 'active' | 'closed' | 'archived';
type ModerationJob = Job & { dbStatus: DbJobStatus };

type JobListProps = {
  jobs: ModerationJob[];
  selectedJob: ModerationJob | null;
  onSelectJob: (job: ModerationJob) => void;
  title: string;
};

const JobList = ({ jobs, selectedJob, onSelectJob, title }: JobListProps) => (
  <Card>
    <CardHeader>
      <CardTitle>{title} ({jobs.length})</CardTitle>
    </CardHeader>
    <CardContent className="p-0">
      <ScrollArea className="h-[676px]">
        <div className="space-y-1 p-2">
          {jobs.map((job) => (
            <button
              key={job.id}
              onClick={() => onSelectJob(job)}
              className={cn(
                'w-full text-left p-3 rounded-lg hover:bg-muted transition-colors border-l-4',
                selectedJob?.id === job.id ? 'bg-primary/10 border-primary' : 'border-transparent',
              )}
            >
              <p className="font-semibold truncate">{job.title}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Building className="h-3 w-3" />
                <span>{job.company.name}</span>
              </div>
            </button>
          ))}
          {jobs.length === 0 && <NoResults message="No jobs in this queue." />}
        </div>
      </ScrollArea>
    </CardContent>
  </Card>
);

export default function ModerationPage() {
  const { toast } = useToast();
  const [jobs, setJobs] = useState<ModerationJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('pending');

  const [selectedPendingId, setSelectedPendingId] = useState<string | null>(null);
  const [selectedClosedId, setSelectedClosedId] = useState<string | null>(null);
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [selectedArchivedId, setSelectedArchivedId] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch('/api/admin/jobs?limit=100', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        items?: Array<Job & { status: DbJobStatus }>;
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load job moderation queue.');

      setJobs((payload?.items ?? []).map((item) => ({ ...item, dbStatus: item.status })));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load moderation queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const pendingJobs = useMemo(() => jobs.filter((j) => j.dbStatus === 'draft'), [jobs]);
  const closedJobs = useMemo(() => jobs.filter((j) => j.dbStatus === 'closed'), [jobs]);
  const approvedJobs = useMemo(() => jobs.filter((j) => j.dbStatus === 'active'), [jobs]);
  const archivedJobs = useMemo(() => jobs.filter((j) => j.dbStatus === 'archived'), [jobs]);

  const selectedPendingJob = useMemo(
    () => pendingJobs.find((j) => j.id === selectedPendingId) ?? pendingJobs[0] ?? null,
    [pendingJobs, selectedPendingId],
  );
  const selectedClosedJob = useMemo(
    () => closedJobs.find((j) => j.id === selectedClosedId) ?? closedJobs[0] ?? null,
    [closedJobs, selectedClosedId],
  );
  const selectedApprovedJob = useMemo(
    () => approvedJobs.find((j) => j.id === selectedActiveId) ?? approvedJobs[0] ?? null,
    [approvedJobs, selectedActiveId],
  );
  const selectedArchivedJob = useMemo(
    () => archivedJobs.find((j) => j.id === selectedArchivedId) ?? archivedJobs[0] ?? null,
    [archivedJobs, selectedArchivedId],
  );

  const persistStatus = useCallback(async (jobId: string, nextStatus: DbJobStatus) => {
    const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
    const token = await resolveNeonJwt(client);
    if (!token) throw new Error('Your sign-in session could not be verified.');

    const response = await fetch(`/api/admin/jobs/${jobId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) throw new Error(payload?.error ?? 'Could not update listing status.');

    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, dbStatus: nextStatus } : j)));
  }, []);

  const handleApprove = useCallback(
    async (jobId: string) => {
      const previous = jobs.find((j) => j.id === jobId)?.dbStatus ?? 'draft';
      try {
        await persistStatus(jobId, 'active');
        toast({
          title: 'Job Approved',
          description: 'The listing is now active and public.',
          variant: 'vibrant',
          action: (
            <ToastAction altText="Undo approval" onClick={() => void persistStatus(jobId, previous)}>
              Undo
            </ToastAction>
          ),
        });
      } catch (error) {
        toast({
          title: 'Update failed',
          description: error instanceof Error ? error.message : 'Could not approve listing.',
          variant: 'destructive',
        });
      }
    },
    [jobs, persistStatus, toast],
  );

  const handleReject = useCallback(
    async (jobId: string) => {
      const previous = jobs.find((j) => j.id === jobId)?.dbStatus ?? 'draft';
      try {
        await persistStatus(jobId, 'archived');
        toast({
          title: 'Job Archived',
          description: 'The listing has been moved to the archived queue.',
          variant: 'destructive',
          action: (
            <ToastAction altText="Undo archive" onClick={() => void persistStatus(jobId, previous)}>
              Undo
            </ToastAction>
          ),
        });
      } catch (error) {
        toast({
          title: 'Update failed',
          description: error instanceof Error ? error.message : 'Could not archive listing.',
          variant: 'destructive',
        });
      }
    },
    [jobs, persistStatus, toast],
  );

  const keyboardJob =
    activeTab === 'pending' ? selectedPendingJob
      : activeTab === 'closed' ? selectedClosedJob
        : null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!keyboardJob || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'a') {
        event.preventDefault();
        void handleApprove(keyboardJob.id);
      } else if (key === 'r') {
        event.preventDefault();
        void handleReject(keyboardJob.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleApprove, handleReject, keyboardJob]);

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Job Moderation"
        description={
          <>
            Review and manage live job posts from Postgres. With a draft or closed job selected, press{' '}
            <kbd className="rounded border bg-secondary px-1.5 py-0.5 text-xs">A</kbd> to publish or{' '}
            <kbd className="rounded border bg-secondary px-1.5 py-0.5 text-xs">R</kbd> to archive.
          </>
        }
      />

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Moderation queue unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => void loadJobs()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading job moderation queue...</span>
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col gap-4">
          <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 h-auto">
            <TabsTrigger value="pending"><ShieldQuestion className="mr-2 text-primary" /> Drafts ({pendingJobs.length})</TabsTrigger>
            <TabsTrigger value="closed"><FileSearch className="mr-2 text-chart-3" /> Closed ({closedJobs.length})</TabsTrigger>
            <TabsTrigger value="approved"><ShieldCheck className="mr-2 text-accent" /> Active ({approvedJobs.length})</TabsTrigger>
            <TabsTrigger value="archived"><ShieldX className="mr-2 text-destructive" /> Archived ({archivedJobs.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <JobList jobs={pendingJobs} selectedJob={selectedPendingJob} onSelectJob={(j) => setSelectedPendingId(j.id)} title="Drafts Queue" />
              </div>
              <div className="lg:col-span-2">
                {selectedPendingJob ? (
                  <ModerationCard key={selectedPendingJob.id} job={selectedPendingJob} onApprove={(id) => void handleApprove(id)} onReject={(id) => void handleReject(id)} />
                ) : (
                  <Card className="h-full flex items-center justify-center min-h-[420px]">
                    <p className="text-muted-foreground">No draft jobs awaiting review.</p>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="closed">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <JobList jobs={closedJobs} selectedJob={selectedClosedJob} onSelectJob={(j) => setSelectedClosedId(j.id)} title="Closed Jobs" />
              </div>
              <div className="lg:col-span-2">
                {selectedClosedJob ? (
                  <ModerationCard key={selectedClosedJob.id} job={selectedClosedJob} onApprove={(id) => void handleApprove(id)} onReject={(id) => void handleReject(id)} />
                ) : (
                  <Card className="h-full flex items-center justify-center min-h-[420px]">
                    <NoResults message="No closed jobs to review." />
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="approved">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <JobList jobs={approvedJobs} selectedJob={selectedApprovedJob} onSelectJob={(j) => setSelectedActiveId(j.id)} title="Active Jobs" />
              </div>
              <div className="lg:col-span-2">
                {selectedApprovedJob ? (
                  <ModerationCard key={selectedApprovedJob.id} job={selectedApprovedJob} onApprove={(id) => void handleApprove(id)} onReject={(id) => void handleReject(id)} />
                ) : (
                  <Card className="h-full flex items-center justify-center min-h-[420px]">
                    <NoResults message="No active jobs to display." />
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="archived">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <JobList jobs={archivedJobs} selectedJob={selectedArchivedJob} onSelectJob={(j) => setSelectedArchivedId(j.id)} title="Archived Jobs" />
              </div>
              <div className="lg:col-span-2">
                {selectedArchivedJob ? (
                  <ModerationCard key={selectedArchivedJob.id} job={selectedArchivedJob} onApprove={(id) => void handleApprove(id)} onReject={(id) => void handleReject(id)} />
                ) : (
                  <Card className="h-full flex items-center justify-center min-h-[420px]">
                    <NoResults message="No archived jobs to display." />
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
