'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AdminMetricCards } from '@/app/admin/_components/metric-cards';
import { PlatformActivityChart } from '@/app/admin/_components/platform-activity-chart';
import LocationBreakdown, { type LocationCount } from '@/app/admin/components/location-breakdown';
import UserDistributionChart, { type RoleCount } from '@/app/admin/components/user-distribution-chart';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { Button } from '@/components/ui/button';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type Breakdown = { roles: RoleCount[]; locations: LocationCount[] };

export default function AdminAnalyticsPage() {
  const [breakdown, setBreakdown] = useState<Breakdown | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBreakdown = useCallback(async () => {
    setLoading(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) return;
      const response = await fetch('/api/admin/analytics/breakdown', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) return;
      setBreakdown((await response.json()) as Breakdown);
    } catch {
      // Keep the empty state until the next refresh.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBreakdown();
  }, [loadBreakdown]);

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Platform Analytics"
        description="A deep dive into your platform's performance metrics."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadBreakdown()} disabled={loading}>
            <RefreshCw className={loading ? 'mr-2 h-4 w-4 animate-spin' : 'mr-2 h-4 w-4'} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <AdminMetricCards />

      <PlatformActivityChart />

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <UserDistributionChart roles={breakdown?.roles} loading={loading} />
        </div>
        <div className="xl:col-span-7">
          <LocationBreakdown locations={breakdown?.locations} loading={loading} />
        </div>
      </div>
    </div>
  );
}
