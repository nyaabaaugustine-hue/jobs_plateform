
'use client';

import dynamic from 'next/dynamic';
import { DollarSign, Users, Briefcase, Shield } from 'lucide-react';
import KpiCard, { KpiCardSkeleton } from '@/app/admin/components/kpi-card';
import JobInsights from '@/app/admin/components/job-insights';
import LocationBreakdown from '@/app/admin/components/location-breakdown';
import { Skeleton } from '@/components/ui/skeleton';
import { useState, useEffect, useCallback } from 'react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

const RevenueChart = dynamic(() => import('@/app/admin/components/revenue-chart'), { 
  ssr: false, 
  loading: () => <Skeleton className="h-[400px] w-full" /> 
});
const UserDistributionChart = dynamic(() => import('@/app/admin/components/user-distribution-chart'), { 
  ssr: false, 
  loading: () => <Skeleton className="h-[400px] w-full" /> 
});


type AdminOverview = {
  users: number;
  companies: number;
  activeJobs: number;
  applications: number;
  openTickets: number;
  postsAwaitingReview: number;
};

export default function AdminAnalyticsPage() {
  const [isClient, setIsClient] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) return;
      const response = await fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!response.ok) return;
      setOverview((await response.json()) as AdminOverview);
    } catch {
      // Keep the empty state until the next refresh.
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isClient) void loadOverview();
  }, [isClient, loadOverview]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-headline text-3xl font-bold">Platform Analytics</h1>
        <p className="text-muted-foreground">A deep dive into your platform's performance metrics.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {!isClient || overviewLoading ? (
            <>
                <KpiCardSkeleton />
                <KpiCardSkeleton />
                <KpiCardSkeleton />
                <KpiCardSkeleton />
            </>
        ) : (
            <>
                <KpiCard
                  title="Total Revenue"
                  value="—"
                  trend="No billing data yet"
                  icon={<DollarSign />}
                />
                <KpiCard
                  title="Active Users"
                  value={overview ? overview.users.toLocaleString() : '—'}
                  trend="—"
                  icon={<Users />}
                />
                <KpiCard
                  title="Active Jobs"
                  value={overview ? overview.activeJobs.toLocaleString() : '—'}
                  trend="—"
                  icon={<Briefcase />}
                />
                <KpiCard
                  title="Pending Moderation"
                  value={overview ? overview.postsAwaitingReview.toLocaleString() : '—'}
                  trend="—"
                  icon={<Shield />}
                />
            </>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RevenueChart />
        </div>
        <div className="lg:col-span-4">
          <UserDistributionChart />
        </div>
      </div>

      {/* Insights and Breakdowns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <JobInsights />
        </div>
        <div className="lg:col-span-5">
          <LocationBreakdown />
        </div>
      </div>
    </div>
  );
}
