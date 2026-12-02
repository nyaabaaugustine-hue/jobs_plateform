'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { ApplicationStatus } from '@/lib/types';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Award,
  CheckCircle,
  Eye,
  FileText,
  MessageSquare,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';

// Define the UI columns and their properties in a single config object.
const statusColumnConfig = [
  { id: 'APPLIED', label: 'Applied', icon: FileText },
  { id: 'SCREENING', label: 'Screening', icon: Eye },
  { id: 'INTERVIEW', label: 'Interview', icon: MessageSquare },
  { id: 'OFFER', label: 'Offer', icon: Award },
  { id: 'HIRED', label: 'Hired', icon: CheckCircle },
  { id: 'REJECTED', label: 'Rejected', icon: XCircle },
] as const;

type StatusColumnLabel = (typeof statusColumnConfig)[number]['label'];

const STAGE_LABELS = statusColumnConfig.map((config) => config.label);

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
    ? value.filter(
        (item): item is Record<string, unknown> =>
          item !== null && typeof item === 'object' && !Array.isArray(item),
      )
    : [];
}

function displayText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function getStatusColumnLabel(appStatus: ApplicationStatus): StatusColumnLabel {
  switch (appStatus) {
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
      return 'Applied';
  }
}

function stageVariant(stage: StatusColumnLabel) {
  switch (stage) {
    case 'Hired':
      return 'success' as const;
    case 'Offer':
      return 'default' as const;
    case 'Interview':
      return 'info' as const;
    case 'Screening':
      return 'warning' as const;
    case 'Rejected':
      return 'danger' as const;
    default:
      return 'secondary' as const;
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StatusColumnLabel>('ALL');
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

  const retryLoading = useCallback(() => setLoadAttempt((attempt) => attempt + 1), []);

  const counts = useMemo(() => {
    const next: Record<StatusColumnLabel, number> = {
      Applied: 0,
      Screening: 0,
      Interview: 0,
      Offer: 0,
      Hired: 0,
      Rejected: 0,
    };
    for (const application of applications) {
      next[getStatusColumnLabel(application.status)] += 1;
    }
    return next;
  }, [applications]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applications.filter((application) => {
      const stage = getStatusColumnLabel(application.status);
      if (statusFilter !== 'ALL' && stage !== statusFilter) return false;
      if (!query) return true;
      return [application.job.title, application.job.company.name, application.job.location]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [applications, search, statusFilter]);

  const inProgress = counts.Applied + counts.Screening + counts.Interview + counts.Offer;
  const offers = counts.Offer + counts.Hired;

  const metrics = [
    { label: 'Total applications', value: applications.length, sub: 'Every role you have applied to', icon: FileText },
    { label: 'In progress', value: inProgress, sub: 'Awaiting a decision or interview', icon: RefreshCw },
    { label: 'Interviews', value: counts.Interview, sub: 'Active interview conversations', icon: MessageSquare },
    { label: 'Offers & hires', value: offers, sub: 'Positive outcomes so far', icon: Award },
  ];

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <DashboardPageHeader
          title="My Applications"
          description="Track your job applications from start to finish."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="rounded-xl border-0 py-4 shadow-none ring-1 ring-foreground/10">
              <CardContent className="space-y-3 p-4">
                <Skeleton className="h-7 w-7 rounded-lg" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className="rounded-xl border-0 p-4 shadow-none ring-1 ring-foreground/10">
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-4">
        <DashboardPageHeader
          title="My Applications"
          description="Track your job applications from start to finish."
        />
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

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="My Applications"
        description="Track your job applications from start to finish."
        actions={
          <>
            <Button variant="outline" onClick={retryLoading}>
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button asChild>
              <Link href="/jobs">Find jobs</Link>
            </Button>
          </>
        }
      />

      <section aria-label="Application totals" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, sub, icon: Icon }) => (
          <Card
            key={label}
            className="gap-4 rounded-xl border-0 bg-gradient-to-t from-primary/5 to-card py-4 text-sm shadow-none ring-1 ring-foreground/10"
          >
            <CardContent className="flex flex-col gap-1 p-4">
              <div className="flex size-7 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{label}</p>
              <p className="text-3xl font-medium leading-none tracking-tight tabular-nums">
                {value.toLocaleString()}
              </p>
              <p className="text-sm text-muted-foreground">{sub}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="flex flex-col gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10">
        <div className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by role, company, or location"
              aria-label="Search applications"
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as 'ALL' | StatusColumnLabel)}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Filter applications by stage">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All stages</SelectItem>
              {STAGE_LABELS.map((label) => (
                <SelectItem key={label} value={label}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="whitespace-nowrap text-xs text-muted-foreground" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'application' : 'applications'}
          </p>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Role</TableHead>
              <TableHead className="hidden md:table-cell">Company</TableHead>
              <TableHead className="hidden lg:table-cell">Location</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="pr-4 text-right">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                    <FileText className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                    <p className="font-medium">
                      {applications.length === 0 ? 'No applications yet' : 'No applications match your filters'}
                    </p>
                    <p className="max-w-md text-sm text-muted-foreground">
                      {applications.length === 0
                        ? 'When you apply for a job it will appear here so you can track your progress.'
                        : 'Try another search term or clear the stage filter.'}
                    </p>
                    {applications.length === 0 ? (
                      <Button asChild size="sm" className="mt-2"><Link href="/jobs">Find jobs</Link></Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() => {
                          setSearch('');
                          setStatusFilter('ALL');
                        }}
                      >
                        Clear filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((application) => {
                const stage = getStatusColumnLabel(application.status);
                return (
                  <TableRow key={application.id}>
                    <TableCell className="max-w-[260px] truncate pl-4 font-medium">
                      <Link href={`/jobs/${application.job.id}`} className="hover:text-primary hover:underline">
                        {application.job.title}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {application.job.company.name}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {application.job.location}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(application.appliedDate)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={stageVariant(stage)}>{stage}</Badge>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        onClick={() => setSelectedApplication(application)}
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> View
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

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
                  <Badge variant={stageVariant(getStatusColumnLabel(selectedApplication.status))}>
                    {getStatusColumnLabel(selectedApplication.status)}
                  </Badge>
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
