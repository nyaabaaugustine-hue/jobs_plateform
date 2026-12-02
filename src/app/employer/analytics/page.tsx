'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase as JobIcon,
  Download,
  UserCheck,
  Users,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import KpiCard from '@/app/employer/components/kpi-card';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useToast } from '@/hooks/use-toast';

const ApplicantSourceChart = dynamic(() => import('../components/applicant-source-chart'), {
  ssr: false,
  loading: () => <Skeleton className="h-[400px] w-full" />,
});
const HiringFunnelChart = dynamic(() => import('@/app/employer/components/hiring-funnel-chart'), {
  ssr: false,
  loading: () => <Skeleton className="h-[400px] w-full" />,
});

type EmployerJob = {
  id: string;
  title: string;
  status: string;
  applicantCount?: number;
};

type Applicant = {
  id: string;
  status: string;
  job: { title: string } | null;
};

type PerformanceRow = {
  id: string;
  title: string;
  applicants: number;
  hired: number;
  conversionRate: number;
  status: string;
};

export default function EmployerAnalyticsPage() {
  const { toast } = useToast();
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified. Please sign in again.');

      const headers = { Authorization: `Bearer ${token}` };
      const [jobsResponse, applicantsResponse] = await Promise.all([
        fetch('/api/employer/jobs', { headers, cache: 'no-store' }),
        fetch('/api/applications?scope=company', { headers, cache: 'no-store' }),
      ]);
      if (!jobsResponse.ok || !applicantsResponse.ok) {
        const failed = !jobsResponse.ok ? jobsResponse : applicantsResponse;
        if (failed.status === 401 || failed.status === 403) {
          throw new Error('Your session has expired or does not have employer access.');
        }
        throw new Error('Some analytics could not be loaded. Please try again.');
      }

      const [jobData, applicantData] = await Promise.all([
        jobsResponse.json(),
        applicantsResponse.json(),
      ]);
      setJobs(jobData.items ?? []);
      setApplicants(applicantData.items ?? []);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'Could not load your analytics.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const activeJobs = useMemo(() => jobs.filter((job) => job.status === 'active'), [jobs]);
  const hired = useMemo(
    () => applicants.filter((application) => application.status === 'HIRED').length,
    [applicants],
  );
  const interviews = useMemo(
    () => applicants.filter((application) => application.status === 'INTERVIEW').length,
    [applicants],
  );

  const performanceRows = useMemo<PerformanceRow[]>(
    () =>
      activeJobs.slice(0, 8).map((job) => {
        const jobApplicants = applicants.filter(
          (application) => application.job?.title === job.title,
        );
        const jobHired = jobApplicants.filter(
          (application) => application.status === 'HIRED',
        ).length;
        return {
          id: job.id,
          title: job.title,
          applicants: jobApplicants.length,
          hired: jobHired,
          conversionRate:
            jobApplicants.length > 0 ? (jobHired / jobApplicants.length) * 100 : 0,
          status: job.status,
        };
      }),
    [activeJobs, applicants],
  );

  const handleExport = () => {
    toast({
      title: 'Exporting Report...',
      description: 'Your analytics report is being generated.',
      variant: 'vibrant',
    });
  };

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Hiring Analytics</h1>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Analytics unavailable</AlertTitle>
          <AlertDescription className="flex items-center gap-3">
            {error}
            <Button variant="outline" size="sm" onClick={() => void loadAnalytics()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Hiring Analytics</h1>
          <p className="text-muted-foreground">
            Analyze your hiring funnel and job performance.
          </p>
        </div>
        <Button onClick={handleExport}>
          <Download className="mr-2" /> Export Report
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full rounded-xl" />
          ))
        ) : (
          <>
            <KpiCard title="Total Applicants" value={String(applicants.length)} icon={<Users />} />
            <KpiCard title="Active Jobs" value={String(activeJobs.length)} icon={<JobIcon />} />
            <KpiCard title="Interviews" value={String(interviews)} icon={<Users />} />
            <KpiCard title="Hired" value={String(hired)} icon={<UserCheck />} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <HiringFunnelChart />
        </div>
        <div className="lg:col-span-2">
          <ApplicantSourceChart />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Job Post Performance</CardTitle>
          <CardDescription>Detailed metrics for each of your active job listings.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job Title</TableHead>
                <TableHead className="text-center">Applicants</TableHead>
                <TableHead className="text-center">Hired</TableHead>
                <TableHead>Conversion Rate</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index}>
                    <TableCell><Skeleton className="h-5 w-3/4" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="mx-auto h-5 w-12" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="mx-auto h-5 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="ml-auto h-6 w-16" /></TableCell>
                  </TableRow>
                ))
              ) : performanceRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No active job listings yet.
                  </TableCell>
                </TableRow>
              ) : (
                performanceRows.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell>
                      <Link
                        href={`/jobs/${job.id}`}
                        className="flex items-center gap-2 font-medium hover:text-primary"
                      >
                        {job.title}
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </TableCell>
                    <TableCell className="text-center font-mono">{job.applicants}</TableCell>
                    <TableCell className="text-center font-mono">{job.hired}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress value={job.conversionRate} className="h-2 w-20" />
                        <span className="font-mono text-xs text-muted-foreground">
                          {job.conversionRate.toFixed(1)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant="outline"
                        className="border-emerald-500/20 bg-emerald-500/10 text-emerald-700"
                      >
                        Active
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
