'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Bookmark, BriefcaseBusiness, FileText, RefreshCw, UserRound } from 'lucide-react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type Application = {
  id: string;
  status: string;
  appliedDate: string;
  job: { title: string; slug: string; company: { name: string } };
};

type SavedJob = {
  jobId: string;
  title: string;
  slug: string;
  location: string;
  company: { name: string };
};

type Profile = {
  name: string;
  email: string;
  professionalTitle?: string | null;
  profileData?: {
    bio?: string;
    skills?: string[];
    experience?: unknown[];
    education?: unknown[];
    resumeKey?: string;
    resumeUrl?: string;
  } | null;
};

function statusLabel(status: string) {
  return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function JobSeekerDashboard() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = await getAuthClient() as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified. Please sign in again.');

      const headers = { Authorization: `Bearer ${token}` };
      const [applicationsResponse, savedResponse, profileResponse] = await Promise.all([
        fetch('/api/applications', { headers, cache: 'no-store' }),
        fetch('/api/saved-jobs', { headers, cache: 'no-store' }),
        fetch('/api/users/me', { headers, cache: 'no-store' }),
      ]);

      if (!applicationsResponse.ok || !savedResponse.ok || !profileResponse.ok) {
        const response = [applicationsResponse, savedResponse, profileResponse].find((item) => !item.ok);
        if (response?.status === 401 || response?.status === 403) {
          throw new Error('Your session has expired or does not have access to this dashboard.');
        }
        throw new Error('Some dashboard information could not be loaded. Please try again.');
      }

      const [applicationData, savedData, profileData] = await Promise.all([
        applicationsResponse.json(),
        savedResponse.json(),
        profileResponse.json(),
      ]);
      setApplications(applicationData.items ?? []);
      setSavedJobs(savedData.items ?? []);
      setProfile(profileData.user ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const interviews = useMemo(
    () => applications.filter((application) => application.status === 'INTERVIEW').length,
    [applications],
  );
  const profileCompletion = useMemo(() => {
    if (!profile) return 0;
    const data = profile.profileData;
    const completed = [
      Boolean(profile.name),
      Boolean(profile.email),
      Boolean(profile.professionalTitle),
      Boolean(data?.bio),
      Boolean(data?.skills?.length),
      Boolean(data?.resumeKey || data?.resumeUrl),
    ].filter(Boolean).length;
    return Math.round((completed / 6) * 100);
  }, [profile]);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Candidate workspace</p>
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="mt-2 text-muted-foreground">
            {profile?.name ? `Welcome back, ${profile.name}.` : 'Your applications, saved jobs, and profile progress.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void loadDashboard()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button asChild variant="outline"><Link href="/dashboard/profile">Edit profile</Link></Button>
          <Button asChild><Link href="/jobs">Find a job</Link></Button>
        </div>
      </header>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Dashboard data unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <section aria-label="Your job search totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Applications sent', value: applications.length, icon: FileText, href: '/dashboard/applications' },
          { label: 'Interviews', value: interviews, icon: BriefcaseBusiness, href: '/dashboard/applications' },
          { label: 'Saved jobs', value: savedJobs.length, icon: Bookmark, href: '/dashboard/saved-jobs' },
          { label: 'Profile completed', value: `${profileCompletion}%`, icon: UserRound, href: '/dashboard/profile' },
        ].map(({ label, value, icon: Icon, href }) => (
          <Card key={label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold">
                {loading ? <span className="inline-block h-9 w-20 animate-pulse rounded bg-muted" /> : value}
              </p>
              <Link href={href} className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">
                View details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Recent applications</CardTitle>
              <CardDescription>Track the latest updates to your applications.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/applications">All applications <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {!loading && applications.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="font-medium">No applications yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Find a role that fits and your applications will appear here.</p>
                <Button asChild size="sm" className="mt-4"><Link href="/jobs">Browse jobs</Link></Button>
              </div>
            ) : applications.slice(0, 5).map((application) => (
              <div key={application.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                <div className="min-w-0">
                  <Link href={`/jobs/${application.job.slug}`} className="font-medium hover:text-primary hover:underline">
                    {application.job.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">{application.job.company.name} · Applied {new Date(application.appliedDate).toLocaleDateString()}</p>
                </div>
                <Badge variant="outline">{statusLabel(application.status)}</Badge>
              </div>
            ))}
            {loading && <div className="h-40 animate-pulse rounded bg-muted" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Saved jobs</CardTitle>
              <CardDescription>Roles you have bookmarked for later.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/saved-jobs">All saved jobs <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {!loading && savedJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="font-medium">No saved jobs</p>
                <p className="mt-1 text-sm text-muted-foreground">Bookmark interesting roles to come back to them later.</p>
                <Button asChild size="sm" className="mt-4"><Link href="/jobs">Explore jobs</Link></Button>
              </div>
            ) : savedJobs.slice(0, 5).map((job) => (
              <div key={job.jobId} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                <div className="min-w-0">
                  <Link href={`/jobs/${job.slug}`} className="font-medium hover:text-primary hover:underline">{job.title}</Link>
                  <p className="text-sm text-muted-foreground">{job.company.name} · {job.location}</p>
                </div>
                <Bookmark className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </div>
            ))}
            {loading && <div className="h-40 animate-pulse rounded bg-muted" />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
