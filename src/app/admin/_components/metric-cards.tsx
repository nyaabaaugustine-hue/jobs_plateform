'use client';

import { useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, Building2, TrendingDown, TrendingUp, UserPlus, Waves } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type Overview = {
  users: number;
  companies: number;
  activeJobs: number;
  applications: number;
  openTickets: number;
  postsAwaitingReview: number;
};

type SeriesPoint = { date: string; applications: number; activeJobs: number; newUsers: number };

type Delta = { label: string; up: boolean } | null;

function percentDelta(current: number, previous: number): Delta {
  if (!previous) return current > 0 ? { label: 'New', up: true } : null;
  const change = ((current - previous) / previous) * 100;
  if (!Number.isFinite(change)) return null;
  return { label: `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`, up: change >= 0 };
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function AdminMetricCards() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [series, setSeries] = useState<SeriesPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('No token');
        const headers = { Authorization: `Bearer ${token}` };
        const [overviewRes, seriesRes] = await Promise.all([
          fetch('/api/admin/overview', { headers, cache: 'no-store' }),
          fetch('/api/admin/analytics/series?days=60', { headers, cache: 'no-store' }),
        ]);
        if (!overviewRes.ok) throw new Error('Failed');
        const nextOverview = (await overviewRes.json()) as Overview;
        const nextSeries = seriesRes.ok ? ((await seriesRes.json()) as { series: SeriesPoint[] }).series : [];
        if (!cancelled) {
          setOverview(nextOverview);
          setSeries(nextSeries ?? []);
        }
      } catch {
        if (!cancelled) {
          setOverview(null);
          setSeries([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const items = useMemo(() => {
    const recent = series.slice(-30);
    const previous = series.slice(-60, -30);
    const usersDelta = percentDelta(sum(recent.map((point) => point.newUsers)), sum(previous.map((point) => point.newUsers)));
    const applicationsDelta = percentDelta(
      sum(recent.map((point) => point.applications)),
      sum(previous.map((point) => point.applications))
    );
    const jobsDelta = percentDelta(
      sum(recent.map((point) => point.activeJobs)),
      sum(previous.map((point) => point.activeJobs))
    );

    return [
      {
        key: 'users',
        label: 'Registered Users',
        value: overview?.users ?? 0,
        icon: UserPlus,
        delta: usersDelta,
        sub: 'New signups over the last 30 days',
      },
      {
        key: 'activeJobs',
        label: 'Active Jobs',
        value: overview?.activeJobs ?? 0,
        icon: BriefcaseBusiness,
        delta: jobsDelta,
        sub: 'Live listings right now',
      },
      {
        key: 'applications',
        label: 'Applications',
        value: overview?.applications ?? 0,
        icon: Waves,
        delta: applicationsDelta,
        sub: 'Applications in the last 30 days',
      },
      {
        key: 'companies',
        label: 'Companies',
        value: overview?.companies ?? 0,
        icon: Building2,
        delta: null,
        sub: 'Employer organisations on board',
      },
    ];
  }, [overview, series]);

  const fmt = (n: number) => n.toLocaleString();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ key, label, value, icon: Icon, delta, sub }) => (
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
                {loading ? <span className="inline-block h-9 w-20 animate-pulse rounded bg-muted" /> : fmt(value)}
              </div>
              {!loading && delta ? (
                <Badge variant={delta.up ? 'default' : 'destructive'}>
                  {delta.up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                  {delta.label}
                </Badge>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">{sub}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
