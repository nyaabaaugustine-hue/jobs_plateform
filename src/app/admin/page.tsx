'use client';

import SystemHealth from './components/system-health';
import { AdminMetricCards } from './_components/metric-cards';
import { PlatformActivityChart } from './_components/platform-activity-chart';
import { RecentApplicationsSection } from './_components/recent-applications';

export default function AdminDashboard() {
  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <AdminMetricCards />
      <PlatformActivityChart />
      <RecentApplicationsSection />
      <SystemHealth />
    </div>
  );
}
