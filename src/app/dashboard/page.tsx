'use client';

import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  FileText,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import { Area, CartesianGrid, Cell, ComposedChart, Label, Line, Pie, PieChart, Tooltip, XAxis } from 'recharts';

import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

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

type RecommendedJob = {
  id: string;
  slug: string;
  title: string;
  location: string;
  company: { name: string };
  skills?: string[] | null;
};

type Profile = {
  name: string;
  email: string;
  professionalTitle?: string | null;
  profileData?: {
    bio?: string;
    skills?: string[];
    location?: string;
    experience?: unknown[];
    education?: unknown[];
    resumeKey?: string;
    resumeUrl?: string;
  } | null;
};

type BadgeVariant = ComponentProps<typeof Badge>['variant'];

const ACTIVITY_CONFIG = {
  applications: { label: 'Applications', color: 'hsl(var(--chart-1))' },
  interviews: { label: 'Interviews', color: 'hsl(var(--chart-2))' },
} satisfies ChartConfig;

const FILLS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

function statusLabel(status: string) {
  return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'HIRED':
      return 'success';
    case 'OFFER':
      return 'default';
    case 'INTERVIEW':
    case 'SHORTLISTED':
      return 'info';
    case 'REJECTED':
      return 'danger';
    case 'WITHDRAWN':
      return 'warning';
    default:
      return 'secondary';
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function withinDays(value: string, from: number, to: number) {
  const date = new Date(value).getTime();
  if (Number.isNaN(date)) return false;
  const age = Date.now() - date;
  return age >= from && age < to;
}

function percentDelta(current: number, previous: number) {
  if (!previous) return current > 0 ? { label: 'New', up: true } : null;
  const change = ((current - previous) / previous) * 100;
  if (!Number.isFinite(change)) return null;
  return { label: `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`, up: change >= 0 };
}

const DAY = 24 * 60 * 60 * 1000;

export default function JobSeekerDashboard() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [recommendedJobs, setRecommendedJobs] = useState<RecommendedJob[]>([]);
  const [allJobs, setAllJobs] = useState<RecommendedJob[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified. Please sign in again.');

      const headers = { Authorization: `Bearer ${token}` };
      const [applicationsResponse, savedResponse, profileResponse, jobsResponse] = await Promise.all([
        fetch('/api/applications', { headers, cache: 'no-store' }),
        fetch('/api/saved-jobs', { headers, cache: 'no-store' }),
        fetch('/api/users/me', { headers, cache: 'no-store' }),
        fetch('/api/jobs?limit=40', { cache: 'no-store' }),
      ]);

      if (!applicationsResponse.ok || !savedResponse.ok || !profileResponse.ok) {
        const response = [applicationsResponse, savedResponse, profileResponse].find((item) => !item.ok);
        if (response?.status === 401 || response?.status === 403) {
          throw new Error('Your session has expired or does not have access to this dashboard.');
        }
        throw new Error('Some dashboard information could not be loaded. Please try again.');
      }

      const [applicationData, savedData, profileData, jobsData] = await Promise.all([
        applicationsResponse.json(),
        savedResponse.json(),
        profileResponse.json(),
        jobsResponse.ok ? jobsResponse.json() : Promise.resolve({ items: [] }),
      ]);
      setApplications(applicationData.items ?? []);
      setSavedJobs(savedData.items ?? []);
      setProfile(profileData.user ?? null);
      setAllJobs((jobsData.items ?? []) as RecommendedJob[]);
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

  const applicationDelta = useMemo(() => {
    const recent = applications.filter((application) => withinDays(application.appliedDate, 0, 30 * DAY)).length;
    const previous = applications.filter((application) => withinDays(application.appliedDate, 30 * DAY, 60 * DAY)).length;
    return percentDelta(recent, previous);
  }, [applications]);

  const recentApplications = useMemo(
    () => applications.filter((application) => withinDays(application.appliedDate, 0, 30 * DAY)).length,
    [applications],
  );

  const activity = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const buckets = new Map<string, { label: string; applications: number; interviews: number }>();

    for (let index = 0; index < 6; index += 1) {
      const date = new Date(start.getFullYear(), start.getMonth() + index, 1);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      buckets.set(key, {
        label: date.toLocaleDateString(undefined, { month: 'short' }),
        applications: 0,
        interviews: 0,
      });
    }

    for (const application of applications) {
      const date = new Date(application.appliedDate);
      if (Number.isNaN(date.getTime())) continue;
      const bucket = buckets.get(`${date.getFullYear()}-${date.getMonth()}`);
      if (!bucket) continue;
      bucket.applications += 1;
      if (application.status === 'INTERVIEW') bucket.interviews += 1;
    }

    return Array.from(buckets.values());
  }, [applications]);

  const statusData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const application of applications) {
      counts.set(application.status, (counts.get(application.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([status, value], index) => ({
      name: statusLabel(status),
      value,
      fill: FILLS[index % FILLS.length],
    }));
  }, [applications]);

  const statusConfig = useMemo(() => {
    const config: ChartConfig = { applications: { label: 'Applications' } };
    for (const entry of statusData) {
      config[entry.name] = { label: entry.name, color: entry.fill };
    }
    return config;
  }, [statusData]);

  const statusTotal = statusData.reduce((total, item) => total + item.value, 0);

  const appliedJobIds = useMemo(
    () => new Set(applications.map((application) => application.job.slug)),
    [applications],
  );
  const savedJobIds = useMemo(() => new Set(savedJobs.map((job) => job.jobId)), [savedJobs]);

  const recommended = useMemo(() => {
    const skills = new Set((profile?.profileData?.skills ?? []).map((skill) => String(skill).toLowerCase()));
    const location = (profile?.profileData?.location ?? '').toLowerCase();
    return allJobs
      .filter((job) => !appliedJobIds.has(job.slug) && !savedJobIds.has(job.id))
      .map((job) => {
        const jobSkills = (job.skills ?? []).map((skill) => String(skill).toLowerCase());
        const skillScore = jobSkills.reduce((score, skill) => (skills.has(skill) ? score + 1 : score), 0);
        const locationScore = location && job.location.toLowerCase().includes(location) ? 1 : 0;
        return { job, score: skillScore * 2 + locationScore };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((entry) => entry.job);
  }, [allJobs, appliedJobIds, savedJobIds, profile]);

  const metrics = [
    {
      key: 'applications',
      label: 'Applications sent',
      value: applications.length,
      icon: FileText,
      delta: applicationDelta,
      sub: `${recentApplications} in the last 30 days`,
      href: '/dashboard/applications',
    },
    {
      key: 'interviews',
      label: 'Interviews',
      value: interviews,
      icon: BriefcaseBusiness,
      delta: null,
      sub: 'Active interview conversations',
      href: '/dashboard/applications',
    },
    {
      key: 'saved',
      label: 'Saved jobs',
      value: savedJobs.length,
      icon: Bookmark,
      delta: null,
      sub: 'Roles bookmarked for later',
      href: '/dashboard/saved-jobs',
    },
    {
      key: 'profile',
      label: 'Profile completed',
      value: `${profileCompletion}%`,
      icon: UserRound,
      delta: null,
      sub: 'Complete your profile to stand out',
      href: '/dashboard/profile',
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Dashboard"
        description={
          profile?.name
            ? `Welcome back, ${profile.name}. Your applications, saved jobs, and profile progress at a glance.`
            : 'Your applications, saved jobs, and profile progress at a glance.'
        }
        actions={
          <>
            <Button variant="outline" onClick={() => void loadDashboard()} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/profile">Edit profile</Link>
            </Button>
            <Button asChild>
              <Link href="/jobs">Find a job</Link>
            </Button>
          </>
        }
      />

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

      <section aria-label="Your job search totals" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ key, label, value, icon: Icon, delta, sub, href }) => (
          <Card
            key={key}
            className="gap-4 rounded-xl border-0 bg-gradient-to-t from-primary/5 to-card py-4 text-sm shadow-none ring-1 ring-foreground/10"
          >
            <CardHeader className="p-4 pb-0">
              <CardTitle>
                <div className="flex size-7 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </div>
              </CardTitle>
              <CardDescription>{label}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-1 p-4 pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-3xl font-medium leading-none tracking-tight tabular-nums">
                  {loading ? <span className="inline-block h-9 w-16 animate-pulse rounded bg-muted" /> : value}
                </div>
                {!loading && delta ? (
                  <Badge variant={delta.up ? 'default' : 'destructive'}>
                    {delta.up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                    {delta.label}
                  </Badge>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">{sub}</p>
              {key === 'profile' ? (
                <Progress value={profileCompletion} className="mt-1 h-1.5" aria-label={`Profile ${profileCompletion}% complete`} />
              ) : null}
              <Link href={href} className="mt-1 inline-flex w-fit items-center gap-1 text-sm font-medium text-primary hover:underline">
                View details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Card className="flex h-full flex-col gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10 xl:col-span-8">
          <CardHeader className="gap-1 p-4 pb-0">
            <CardTitle className="text-base font-medium leading-none">Application activity</CardTitle>
            <CardDescription>Applications and interviews over the last six months.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 p-4 pt-0">
            {loading ? (
              <div className="h-72 w-full animate-pulse rounded-lg bg-muted" />
            ) : (
              <ChartContainer config={ACTIVITY_CONFIG} className="aspect-auto h-72 w-full">
                <ComposedChart data={activity} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fillCandidateApplications" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-applications)" stopOpacity={0.36} />
                      <stop offset="95%" stopColor="var(--color-applications)" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeOpacity={0.5} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                  <Area
                    dataKey="applications"
                    type="natural"
                    fill="url(#fillCandidateApplications)"
                    stroke="var(--color-applications)"
                    strokeWidth={1.25}
                    dot={false}
                    fillOpacity={1}
                  />
                  <Line
                    dataKey="interviews"
                    type="natural"
                    stroke="var(--color-interviews)"
                    strokeWidth={1.4}
                    dot={false}
                  />
                </ComposedChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10 xl:col-span-4">
          <CardHeader className="gap-1 p-4 pb-0">
            <CardTitle className="text-base font-medium leading-none">Application status</CardTitle>
            <CardDescription>Where your applications stand right now.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col p-4 pt-0">
            {loading ? (
              <div className="mx-auto h-56 w-56 animate-pulse rounded-full bg-muted" />
            ) : statusData.length > 0 ? (
              <>
                <ChartContainer
                  config={statusConfig}
                  className="mx-auto aspect-square h-full max-h-[260px] min-h-[220px] w-full"
                  role="img"
                  aria-label="Application status distribution"
                >
                  <PieChart>
                    <Tooltip content={<ChartTooltipContent nameKey="name" />} />
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} strokeWidth={4}>
                      {statusData.map((entry) => (
                        <Cell key={`cell-${entry.name}`} fill={entry.fill} />
                      ))}
                      <Label
                        position="center"
                        value={String(statusTotal)}
                        fill="hsl(var(--foreground))"
                        fontSize={22}
                        fontWeight={600}
                      />
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3">
                  {statusData.map((entry) => (
                    <li key={entry.name} className="flex items-center gap-2 text-xs">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: entry.fill }} />
                      <span className="truncate text-muted-foreground">{entry.name}</span>
                      <span className="ml-auto font-medium tabular-nums">{entry.value}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center">
                <FileText className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <p className="font-medium">No applications yet</p>
                <p className="text-sm text-muted-foreground">Apply to a role and your status breakdown will appear here.</p>
                <Button asChild size="sm" className="mt-2"><Link href="/jobs">Browse jobs</Link></Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Card className="flex h-full flex-col gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10 xl:col-span-8">
          <CardHeader className="gap-1 p-4 pb-0">
            <CardTitle className="text-base font-medium leading-none">Recent applications</CardTitle>
            <CardDescription>Your latest applications and their current status.</CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/applications">
                  All applications <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Role</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Applied</TableHead>
                  <TableHead className="pr-4 text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <TableRow key={index}>
                      <TableCell className="pl-4"><div className="h-4 w-40 animate-pulse rounded bg-muted" /></TableCell>
                      <TableCell><div className="h-4 w-24 animate-pulse rounded bg-muted" /></TableCell>
                      <TableCell><div className="h-4 w-20 animate-pulse rounded bg-muted" /></TableCell>
                      <TableCell className="pr-4"><div className="ml-auto h-4 w-16 animate-pulse rounded bg-muted" /></TableCell>
                    </TableRow>
                  ))
                ) : applications.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                        <FileText className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                        <p className="font-medium">No applications yet</p>
                        <p className="text-sm text-muted-foreground">Find a role that fits and your applications will appear here.</p>
                        <Button asChild size="sm" className="mt-2"><Link href="/jobs">Browse jobs</Link></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  applications.slice(0, 6).map((application) => (
                    <TableRow key={application.id}>
                      <TableCell className="max-w-[240px] truncate pl-4 font-medium">
                        <Link href={`/jobs/${application.job.slug}`} className="hover:text-primary hover:underline">
                          {application.job.title}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{application.job.company.name}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(application.appliedDate)}</TableCell>
                      <TableCell className="pr-4 text-right">
                        <Badge variant={statusVariant(application.status)}>{statusLabel(application.status)}</Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10 xl:col-span-4">
          <CardHeader className="gap-1 p-4 pb-0">
            <CardTitle className="text-base font-medium leading-none">Saved jobs</CardTitle>
            <CardDescription>Roles you have bookmarked for later.</CardDescription>
            <CardAction>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/saved-jobs">
                  View all <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col p-4 pt-0">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="space-y-2">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
                  </div>
                ))}
              </div>
            ) : savedJobs.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center">
                <Bookmark className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <p className="font-medium">No saved jobs</p>
                <p className="text-sm text-muted-foreground">Bookmark interesting roles to come back to them later.</p>
                <Button asChild size="sm" className="mt-2"><Link href="/jobs">Explore jobs</Link></Button>
              </div>
            ) : (
              <ul className="divide-y">
                {savedJobs.slice(0, 5).map((job) => (
                  <li key={job.jobId}>
                    <Link
                      href={`/jobs/${job.slug}`}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:text-primary"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{job.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {job.company.name} · {job.location}
                        </span>
                      </span>
                      <Bookmark className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="flex flex-col gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10">
        <CardHeader className="gap-1 p-4 pb-0">
          <CardTitle className="text-base font-medium leading-none">Recommended for you</CardTitle>
          <CardDescription>Roles matched to your skills and location.</CardDescription>
          <CardAction>
            <Button asChild variant="outline" size="sm">
              <Link href="/jobs">
                Browse all <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          ) : recommended.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center">
              <BriefcaseBusiness className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-medium">No recommendations yet</p>
              <p className="text-sm text-muted-foreground">
                Add skills and a location to your profile to get matched roles.
              </p>
              <Button asChild size="sm" className="mt-2"><Link href="/dashboard/profile">Complete profile</Link></Button>
            </div>
          ) : (
            <ul className="divide-y">
              {recommended.map((job) => (
                <li key={job.id}>
                  <Link
                    href={`/jobs/${job.slug}`}
                    className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:text-primary"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{job.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {job.company.name} · {job.location}
                      </span>
                    </span>
                    <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
