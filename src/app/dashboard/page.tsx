
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DUMMY_JOBS, DUMMY_APPLICATIONS } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import JobRecommendations from '@/components/job-recommendations';
import KpiCard, { KpiCardSkeleton } from './components/KpiCard';
import { FileText, Bookmark, Eye, Search, UserCheck, RefreshCw } from 'lucide-react';
import ApplicationStatusTracker from './components/ApplicationStatusTracker';
import ProfileCompletion from './components/ProfileCompletion';
import SavedJobsSummary from './components/SavedJobsSummary';
import { WidgetErrorBoundary } from '@/components/shared/widget-error-boundary';
import { formatNumber, formatTime } from '@/lib/format';

export default function JobSeekerDashboard() {
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  useEffect(() => {
    setIsClient(true);
    setLastUpdated(formatTime());
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setLastUpdated(formatTime());
    window.setTimeout(() => setIsRefreshing(false), 700);
  };

  const savedJobs = DUMMY_JOBS.filter((job, index) => [3, 4, 6, 8, 10].includes(index));
  const interviewsScheduled = DUMMY_APPLICATIONS.filter((a) => a.status === 'INTERVIEW').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
            <h1 className="font-headline text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Welcome back — here is your job search overview.</p>
            {lastUpdated && (
              <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">Last updated: {lastUpdated}</p>
            )}
        </div>
        <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
              <RefreshCw className={isRefreshing ? 'mr-2 animate-spin' : 'mr-2'} />
              Refresh
            </Button>
            <Button asChild variant="outline"><Link href="/dashboard/profile">Edit Profile</Link></Button>
            <Button asChild className="bg-primary"><Link href="/jobs"><Search className="mr-2"/> Find a Job</Link></Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="flex flex-wrap items-center gap-2" role="note" aria-label="Demo data disclaimer">
        <h2 className="text-sm font-semibold">Key metrics</h2>
        <Badge variant="warning">Demo data</Badge>
        <p className="text-xs text-muted-foreground">Sample figures shown for demonstration — not your real activity.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {!isClient ? (
          <>
            <KpiCardSkeleton />
            <KpiCardSkeleton />
            <KpiCardSkeleton />
            <KpiCardSkeleton />
          </>
        ) : (
          <>
            <KpiCard
              title="Applications Sent"
              value={formatNumber(DUMMY_APPLICATIONS.length)}
              trend={`+${formatNumber(DUMMY_APPLICATIONS.filter(a => a.status === "APPLIED").length)} this month`}
              icon={<FileText />}
            />
            <KpiCard
              title="Interviews"
              value={formatNumber(interviewsScheduled)}
              trend="+2 this week"
              icon={<UserCheck />}
            />
            <KpiCard
              title="Profile Views"
              value="42"
              trend="+15% this week"
              icon={<Eye />}
            />
            <KpiCard
              title="Saved Jobs"
              value={savedJobs.length.toString()}
              trend="1 new today"
              icon={<Bookmark />}
              trendDirection="down"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
            <WidgetErrorBoundary title="Application tracker unavailable">
              <ApplicationStatusTracker />
            </WidgetErrorBoundary>
            <WidgetErrorBoundary title="Recommendations unavailable">
              <JobRecommendations />
            </WidgetErrorBoundary>
        </div>
        <div className="lg:col-span-5 space-y-6">
            <WidgetErrorBoundary title="Profile progress unavailable">
              <ProfileCompletion />
            </WidgetErrorBoundary>
            <WidgetErrorBoundary title="Saved jobs unavailable">
              <SavedJobsSummary />
            </WidgetErrorBoundary>
        </div>
      </div>
    </div>
  );
}
