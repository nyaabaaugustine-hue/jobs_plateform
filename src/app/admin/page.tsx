'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, BriefcaseBusiness, Building2, FileText, Headset, Users } from 'lucide-react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import SystemHealth from './components/system-health';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Overview = {
  users: number;
  companies: number;
  activeJobs: number;
  applications: number;
  openTickets: number;
  postsAwaitingReview: number;
};

const metrics: Array<{
  key: keyof Overview;
  label: string;
  icon: typeof Users;
  href: string;
}> = [
  { key: 'activeJobs', label: 'Active jobs', icon: BriefcaseBusiness, href: '/admin/jobs' },
  { key: 'users', label: 'Registered users', icon: Users, href: '/admin/users' },
  { key: 'companies', label: 'Companies', icon: Building2, href: '/admin/companies' },
  { key: 'applications', label: 'Applications', icon: FileText, href: '/admin/jobs' },
  { key: 'openTickets', label: 'Open support tickets', icon: Headset, href: '/admin/support' },
  { key: 'postsAwaitingReview', label: 'Posts awaiting review', icon: FileText, href: '/admin/content' },
];

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified. Please sign in again.');

      const response = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(response.status === 401 || response.status === 403
          ? 'You do not have permission to view this dashboard.'
          : 'Could not load the latest platform totals.');
      }
      setOverview(await response.json());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  return (
    <main className="space-y-8 p-6 md:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Platform overview</h1>
          <p className="mt-2 text-muted-foreground">Current totals from your platform records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/admin/users">Manage users</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/jobs/new">Create a job listing</Link>
          </Button>
        </div>
      </header>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Dashboard data unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadOverview()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <section aria-label="Platform totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
        {metrics.map(({ key, label, icon: Icon, href }) => (
          <Card key={key} className="transition-colors hover:border-primary/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold">
                {loading ? <span className="inline-block h-9 w-20 animate-pulse rounded bg-muted" /> : overview?.[key] ?? '—'}
              </p>
              <Link href={href} className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">
                View details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Common tasks</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="outline"><Link href="/admin/jobs">Review job listings</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/companies">Review companies</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/support">Handle support</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/content">Review content</Link></Button>
        </CardContent>
      </Card>

      <SystemHealth />
    </main>
  );
}
