'use client';

import { AdminMetricCards } from './_components/metric-cards';
import { ObservabilityCards } from './_components/observability-cards';
import { PlatformActivityChart } from './_components/platform-activity-chart';
import { RecentApplicationsSection } from './_components/recent-applications';

export default function AdminDashboard() {
  return (
    <div className="flex flex-col gap-4">
      <ObservabilityCards />
      <AdminMetricCards />
      <PlatformActivityChart />
      <RecentApplicationsSection />
    </div>
  );
}
