'use client';

import React, { useCallback, useState, useEffect } from 'react';
import type { ApplicationStatus } from '@/lib/types';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FileText, Eye, MessageSquare, Award, CheckCircle, XCircle } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

// Define the UI columns and their properties in a single config object.
const statusColumnConfig = [
    { id: 'APPLIED', label: 'Applied', icon: FileText, textColor: 'text-primary dark:text-primary', bgColor: 'bg-primary/5', borderColor: 'border-primary/20' },
    { id: 'SCREENING', label: 'Screening', icon: Eye, textColor: 'text-amber-700 dark:text-yellow-400', bgColor: 'bg-yellow-500/5', borderColor: 'border-yellow-500/20' },
    { id: 'INTERVIEW', label: 'Interview', icon: MessageSquare, textColor: 'text-purple-800 dark:text-purple-400', bgColor: 'bg-purple-500/5', borderColor: 'border-purple-500/20' },
    { id: 'OFFER', label: 'Offer', icon: Award, textColor: 'text-orange-600 dark:text-orange-400', bgColor: 'bg-orange-500/5', borderColor: 'border-orange-500/20' },
    { id: 'HIRED', label: 'Hired', icon: CheckCircle, textColor: 'text-emerald-700 dark:text-emerald-400', bgColor: 'bg-emerald-500/5', borderColor: 'border-emerald-500/20' },
    { id: 'REJECTED', label: 'Rejected', icon: XCircle, textColor: 'text-destructive', bgColor: 'bg-destructive/5', borderColor: 'border-destructive/20' },
] as const;

type StatusColumnLabel = typeof statusColumnConfig[number]['label'];

/** Shape returned by `GET /api/applications` (Neon Postgres rows). */
type TimelineEvent = { at: string; label: string; note?: string };

type ApplicationRow = {
  id: string;
  status: ApplicationStatus;
  appliedDate: string;
  jobId: string;
  coverLetter?: string;
  resumeName?: string | null;
  hasResume?: boolean;
  profileSnapshot?: {
    name?: string;
    email?: string;
    headline?: string;
    bio?: string;
    location?: string;
    phone?: string;
    skills?: string[];
    experience?: unknown[];
    education?: unknown[];
  } | null;
  timelineEvents?: TimelineEvent[];
  job: {
    id: string;
    title: string;
    location: string;
    company: { id: string; name: string };
  };
};

function recordList(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> =>
        item !== null && typeof item === 'object' && !Array.isArray(item))
    : [];
}

function displayText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

// A helper function to map data model status to UI column label
const getStatusColumnLabel = (appStatus: ApplicationStatus): StatusColumnLabel => {    switch (appStatus) {
        case 'APPLIED':
            return 'Applied';
        case 'UNDER_REVIEW':
        case 'SHORTLISTED':
            return 'Screening';
        case 'INTERVIEW':
            return 'Interview';
        case 'OFFER':
            return 'Offer';
        case 'HIRED':
            return 'Hired';
        case 'REJECTED':
            return 'Rejected';
        default:
            return 'Applied'; // Fallback
    }
};


export default function ApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [mobileStatus, setMobileStatus] = useState<StatusColumnLabel | 'ALL'>('ALL');
  const [selectedApplication, setSelectedApplication] = useState<ApplicationRow | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setLoadError('');
      try {
        const client = (await getAuthClient()) as {
          getSession: (...args: unknown[]) => Promise<unknown>;
        };
        const token = await resolveNeonJwt(client);

        if (!token) {
          if (!cancelled) setLoadError('Your sign-in session could not be verified. Sign in again or retry.');
          return;
        }

        const response = await fetch('/api/applications', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });

        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { error?: string } | null;
          if (!cancelled) {
            setLoadError(data?.error ?? 'We could not load your applications. Please try again.');
          }
          return;
        }

        const data = (await response.json()) as { items?: ApplicationRow[] };
        if (!cancelled) setApplications(data.items ?? []);
      } catch (error) {
        console.error('Failed to load applications from the database', error);
        if (!cancelled) setLoadError('We could not load your applications. Check your connection and try again.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  const applicationsByStatus = applications.reduce((acc, app) => {
      const columnLabel = getStatusColumnLabel(app.status);
      if (!acc[columnLabel]) {
          acc[columnLabel] = [];
      }
      acc[columnLabel].push(app);
      return acc;
  }, {} as Record<StatusColumnLabel, ApplicationRow[]>);

  const retryLoading = useCallback(() => setLoadAttempt((attempt) => attempt + 1), []);

  if (isLoading) {
    return (
       <div className="flex flex-col gap-4">
        <div>
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-4 w-1/2 mt-2" />
        </div>
        <div className="flex gap-6 overflow-x-auto pb-4">
          {statusColumnConfig.map((config) => (
            <div key={config.id} className="w-80 shrink-0">
              <Skeleton className="h-6 w-24 mb-4" />
              <div className="space-y-4 bg-secondary p-2 rounded-lg h-full">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">My Applications</h1>
          <p className="text-muted-foreground">Track your job applications from start to finish.</p>
        </div>
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <h2 className="font-semibold">Applications couldn&apos;t be loaded</h2>
          <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={retryLoading}>Try again</Button>
            <Button asChild variant="outline"><Link href="/login">Sign in</Link></Button>
          </div>
        </div>
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">My Applications</h1>
          <p className="text-muted-foreground">Track your job applications from start to finish.</p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 text-center">
          <FileText className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 font-headline text-xl font-bold">No applications yet</h2>
          <p className="mt-2 max-w-md text-muted-foreground">
            When you apply for a job it will appear here so you can track your progress.
          </p>
          <Button asChild className="mt-6">
            <Link href="/jobs">Find jobs</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">My Applications</h1>
        <p className="text-muted-foreground">Track your job applications from start to finish.</p>
      </div>

      <div className="grid gap-2 md:hidden">
        <label htmlFor="mobile-application-stage" className="text-sm font-medium">
          Filter by stage
        </label>
        <select
          id="mobile-application-stage"
          value={mobileStatus}
          onChange={(event) => setMobileStatus(event.target.value as StatusColumnLabel | 'ALL')}
          className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="ALL">All stages</option>
          {statusColumnConfig.map(({ label }) => (
            <option key={label} value={label}>{label}</option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {applications.length} {applications.length === 1 ? 'application' : 'applications'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 pb-4 md:flex md:overflow-x-auto">
        {statusColumnConfig
          .filter((config) => mobileStatus === 'ALL' || config.label === mobileStatus)
          .map((config) => {
          const Icon = config.icon;
          const appsInStatus = applicationsByStatus[config.label] || [];
          return (
            <section key={config.id} aria-label={`${config.label} applications`} className="w-full md:w-80 md:shrink-0">
              <h2 className={cn("font-semibold mb-4 px-1 flex items-center gap-2", config.textColor)}>
                <Icon className="h-5 w-5" aria-hidden="true" />
                {config.label} ({appsInStatus.length})
              </h2>
              <div className={cn("space-y-4 p-2 rounded-lg border-t-4 md:min-h-40", config.bgColor, config.borderColor)}>
                {appsInStatus.map((app) => (
                  <Card key={app.id} className="w-full shadow-sm">
                    <CardHeader>
                      <CardTitle className="text-base">{app.job.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm font-medium">{app.job.company.name}</p>
                      <p className="text-xs text-muted-foreground">Applied: {new Date(app.appliedDate).toLocaleDateString()}</p>
                      <Badge variant="outline" className="mt-2">{app.job.location}</Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-1 h-8 px-2 text-xs"
                        onClick={() => setSelectedApplication(app)}
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> View details
                      </Button>
                    </CardContent>
                  </Card>
                ))}
                {appsInStatus.length === 0 && (
                  <div className="flex min-h-24 items-center justify-center rounded-lg border-2 border-dashed text-sm text-muted-foreground">
                      No applications in this stage
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <Dialog
        open={Boolean(selectedApplication)}
        onOpenChange={(open) => {
          if (!open) setSelectedApplication(null);
        }}
      >
        <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-lg">
          {selectedApplication && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedApplication.job.title}</DialogTitle>
                <DialogDescription>
                  {selectedApplication.job.company.name} · Applied{' '}
                  {new Date(selectedApplication.appliedDate).toLocaleDateString()}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{getStatusColumnLabel(selectedApplication.status)}</Badge>
                  <Badge variant="outline">{selectedApplication.job.location}</Badge>
                </div>

                <section className="space-y-1">
                  <h3 className="font-semibold">CV submitted</h3>
                  <p className="flex items-center gap-2 rounded-lg bg-secondary/60 p-3 text-muted-foreground">
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {selectedApplication.resumeName
                      ?? (selectedApplication.hasResume ? 'CV attached' : 'No CV attached')}
                  </p>
                </section>

                <section className="space-y-1">
                  <h3 className="font-semibold">Cover letter</h3>
                  {selectedApplication.coverLetter ? (
                    <p className="whitespace-pre-line rounded-lg border bg-secondary/30 p-3 text-muted-foreground">
                      {selectedApplication.coverLetter}
                    </p>
                  ) : (
                    <p className="text-muted-foreground">No cover letter was submitted.</p>
                  )}
                </section>

                {selectedApplication.profileSnapshot && (
                  <section className="space-y-2">
                    <h3 className="font-semibold">Profile snapshot</h3>
                    <div className="space-y-2 rounded-lg border p-3 text-muted-foreground">
                      {selectedApplication.profileSnapshot.headline && (
                        <p className="font-medium text-foreground">
                          {selectedApplication.profileSnapshot.headline}
                        </p>
                      )}
                      {selectedApplication.profileSnapshot.location && (
                        <p>{selectedApplication.profileSnapshot.location}</p>
                      )}
                      {selectedApplication.profileSnapshot.bio && (
                        <p className="whitespace-pre-line">{selectedApplication.profileSnapshot.bio}</p>
                      )}
                      {(selectedApplication.profileSnapshot.skills ?? []).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {(selectedApplication.profileSnapshot.skills ?? []).map((skill) => (
                            <Badge key={skill} variant="secondary" className="text-[11px]">{skill}</Badge>
                          ))}
                        </div>
                      )}
                      {recordList(selectedApplication.profileSnapshot.experience).length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide">Experience</p>
                          <ul className="mt-1 space-y-1">
                            {recordList(selectedApplication.profileSnapshot.experience).map((entry, index) => (
                              <li key={`experience-${index}`}>
                                <span className="font-medium text-foreground">{displayText(entry.title)}</span>
                                {displayText(entry.company) ? ` · ${displayText(entry.company)}` : ''}
                                {displayText(entry.period) ? ` (${displayText(entry.period)})` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {recordList(selectedApplication.profileSnapshot.education).length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide">Education</p>
                          <ul className="mt-1 space-y-1">
                            {recordList(selectedApplication.profileSnapshot.education).map((entry, index) => (
                              <li key={`education-${index}`}>
                                <span className="font-medium text-foreground">{displayText(entry.institution)}</span>
                                {displayText(entry.degree) ? ` · ${displayText(entry.degree)}` : ''}
                                {displayText(entry.period) ? ` (${displayText(entry.period)})` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                <section className="space-y-1">
                  <h3 className="font-semibold">Status timeline</h3>
                  {(selectedApplication.timelineEvents ?? []).length > 0 ? (
                    <ol className="space-y-2 border-l pl-4 text-muted-foreground">
                      {(selectedApplication.timelineEvents ?? []).map((event, index) => (
                        <li key={`${event.at}-${index}`}>
                          <p className="font-medium text-foreground">{event.label}</p>
                          <p className="text-xs">
                            {event.at ? new Date(event.at).toLocaleString() : ''}
                            {event.note ? ` — ${event.note}` : ''}
                          </p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-muted-foreground">No timeline events yet.</p>
                  )}
                </section>
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline">Close</Button>
                </DialogClose>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
