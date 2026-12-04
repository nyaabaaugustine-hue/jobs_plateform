'use client';

import { useEffect, useState } from 'react';
import { Activity, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type Observability = {
  p95LatencyMs: number | null;
  errorRatePerMin: number | null;
  source: 'sentry' | 'unconfigured';
  window: string;
};

export function ObservabilityCards() {
  const [data, setData] = useState<Observability | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('No token');
        const res = await fetch('/api/admin/observability', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Failed');
        const json = (await res.json()) as Observability;
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const fmtMs = (v: number | null) => (v == null ? '—' : `${v.toLocaleString()} ms`);
  const fmtRate = (v: number | null) => (v == null ? '—' : `${v.toLocaleString()} / min`);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Card className="gap-4 rounded-xl border-0 bg-gradient-to-t from-primary/5 to-card py-4 text-sm shadow-none ring-1 ring-foreground/10">
        <CardHeader className="p-4 pb-0">
          <CardTitle>
            <div className="flex size-7 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
              <Activity className="size-4" aria-hidden="true" />
            </div>
          </CardTitle>
          <CardDescription>p95 latency (Sentry, {data?.window ?? '24h'})</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 p-4 pt-0">
          <div className="text-3xl font-medium leading-none tracking-tight tabular-nums">
            {loading ? <span className="inline-block h-9 w-24 animate-pulse rounded bg-muted" /> : fmtMs(data?.p95LatencyMs ?? null)}
          </div>
          <p className="text-sm text-muted-foreground">
            {data?.source === 'unconfigured' ? 'Set SENTRY_AUTH_TOKEN to enable' : '95th percentile transaction duration'}
          </p>
        </CardContent>
      </Card>

      <Card className="gap-4 rounded-xl border-0 bg-gradient-to-t from-primary/5 to-card py-4 text-sm shadow-none ring-1 ring-foreground/10">
        <CardHeader className="p-4 pb-0">
          <CardTitle>
            <div className="flex size-7 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
              <AlertTriangle className="size-4" aria-hidden="true" />
            </div>
          </CardTitle>
          <CardDescription>Error rate (Sentry, {data?.window ?? '24h'})</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 p-4 pt-0">
          <div className="text-3xl font-medium leading-none tracking-tight tabular-nums">
            {loading ? <span className="inline-block h-9 w-24 animate-pulse rounded bg-muted" /> : fmtRate(data?.errorRatePerMin ?? null)}
          </div>
          <p className="text-sm text-muted-foreground">
            {data?.source === 'unconfigured' ? 'Set SENTRY_AUTH_TOKEN to enable' : 'Average error events per minute'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
