'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, BriefcaseBusiness, Plus, RefreshCw, Users, UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type EmployerJob = {
  id: string;
  title: string;
  slug: string;
  status: string;
  applicantCount: number;
};

type Applicant = {
  id: string;
  status: string;
  appliedDate: string;
  applicant: { id: string; name: string; email: string; avatar: string | null } | null;
  job: { title: string };
};

function displayStatus(status: string) {
  return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function EmployerDashboard() {
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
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
      const [jobsResponse, applicantsResponse] = await Promise.all([
        fetch('/api/employer/jobs', { headers, cache: 'no-store' }),
        fetch('/api/applications?scope=company', { headers, cache: 'no-store' }),
      ]);
      if (!jobsResponse.ok || !applicantsResponse.ok) {
        const response = !jobsResponse.ok ? jobsResponse : applicantsResponse;
        if (response.status === 401 || response.status === 403) {
          throw new Error('Your session has expired or does not have employer access.');
        }
        throw new Error('Some hiring information could not be loaded. Please try again.');
      }

      const [jobData, applicantData] = await Promise.all([jobsResponse.json(), applicantsResponse.json()]);
      setJobs(jobData.items ?? []);
      setApplicants(applicantData.items ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load your employer dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const activeJobs = useMemo(() => jobs.filter((job) => job.status === 'active').length, [jobs]);
  const interviews = useMemo(
    () => applicants.filter((application) => application.status === 'INTERVIEW').length,
    [applicants],
  );
  const hired = useMemo(
    () => applicants.filter((application) => application.status === 'HIRED').length,
    [applicants],
  );
  const recentApplicants = applicants.slice(0, 6);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Employer workspace</p>
          <h1 className="mt-1 font-headline text-3xl font-bold">Hiring overview</h1>
          <p className="mt-2 text-muted-foreground">Manage your job listings and review candidates.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void loadDashboard()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button asChild variant="outline"><Link href="/employer/applicants">View applicants</Link></Button>
          <Button asChild><Link href="/employer/jobs/new"><Plus className="mr-2 h-4 w-4" /> Post a job</Link></Button>
        </div>
      </header>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Hiring data unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <section aria-label="Hiring totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Active jobs', value: activeJobs, icon: BriefcaseBusiness, href: '/employer/jobs' },
          { label: 'Applicants', value: applicants.length, icon: Users, href: '/employer/applicants' },
          { label: 'Interviews', value: interviews, icon: UserRoundCheck, href: '/employer/applicants' },
          { label: 'Hired', value: hired, icon: UserRoundPlus, href: '/employer/applicants' },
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Your job listings</CardTitle>
              <CardDescription>Current status and candidate activity.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/employer/jobs">Manage jobs <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {!loading && jobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="font-medium">No job listings yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Create a listing to start receiving applications.</p>
                <Button asChild size="sm" className="mt-4"><Link href="/employer/jobs/new">Post your first job</Link></Button>
              </div>
            ) : jobs.slice(0, 6).map((job) => (
              <div key={job.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                <div className="min-w-0">
                  <Link href={`/employer/jobs/${job.id}/edit`} className="font-medium hover:text-primary hover:underline">{job.title}</Link>
                  <p className="text-sm text-muted-foreground">{job.applicantCount} applicant{job.applicantCount === 1 ? '' : 's'}</p>
                </div>
                <Badge variant={job.status === 'active' ? 'success' : 'outline'}>{displayStatus(job.status)}</Badge>
              </div>
            ))}
            {loading && <div className="h-40 animate-pulse rounded bg-muted" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Recent applicants</CardTitle>
              <CardDescription>Latest applications across your job listings.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/employer/applicants">Review all <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {!loading && applicants.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="font-medium">No applicants yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Applications will appear here when candidates apply.</p>
              </div>
            ) : recentApplicants.map((application) => (
              <div key={application.id} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar>
                    <AvatarImage src={application.applicant?.avatar ?? undefined} alt="" />
                    <AvatarFallback>{application.applicant?.name?.slice(0, 1) ?? 'C'}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{application.applicant?.name ?? 'Candidate'}</p>
                    <p className="truncate text-sm text-muted-foreground">{application.job.title}</p>
                  </div>
                </div>
                <Badge variant="outline">{displayStatus(application.status)}</Badge>
              </div>
            ))}
            {loading && <div className="h-40 animate-pulse rounded bg-muted" />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
