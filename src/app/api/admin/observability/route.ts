import { NextResponse } from 'next/server';
import { authErrorResponse, requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type SentryStats = {
  p95LatencyMs: number | null;
  errorRatePerMin: number | null;
  source: 'sentry' | 'unconfigured';
  window: string;
};

async function fetchSentryJson(url: string, token: string) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Sentry API ${res.status}`);
  return res.json() as Promise<unknown>;
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    const token = process.env.SENTRY_AUTH_TOKEN?.trim();
    const org = process.env.SENTRY_ORG?.trim() || 'chapelhill';
    const project = process.env.SENTRY_PROJECT?.trim() || 'chapel-hill';
    const window = '24h';

    if (!token) {
      const payload: SentryStats = { p95LatencyMs: null, errorRatePerMin: null, source: 'unconfigured', window };
      return NextResponse.json(payload);
    }

    const base = 'https://sentry.io/api/0';
    const now = Math.floor(Date.now() / 1000);
    const since = now - 24 * 60 * 60;

    // p95 transaction duration (ms)
    let p95LatencyMs: number | null = null;
    try {
      const statsUrl = `${base}/organizations/${encodeURIComponent(org)}/events-stats/?project=${encodeURIComponent(project)}&statsPeriod=${window}&interval=1h&yAxis=p95(transaction.duration)&referrer=admin-observability`;
      const stats = await fetchSentryJson(statsUrl, token) as { data?: Array<[number, Array<{ count: number } | number>]> };
      const points: number[] = [];
      for (const [, buckets] of stats.data ?? []) {
        for (const b of buckets ?? []) {
          const v = typeof b === 'number' ? b : (b?.count ?? 0);
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) points.push(v);
        }
      }
      if (points.length) {
        points.sort((a, b) => a - b);
        p95LatencyMs = Math.round(points[Math.floor(points.length * 0.95)] ?? points[points.length - 1]);
      }
    } catch (e) {
      console.warn('[admin/observability] p95 fetch failed', e);
    }

    // error rate (events/min over window)
    let errorRatePerMin: number | null = null;
    try {
      const errUrl = `${base}/projects/${encodeURIComponent(org)}/${encodeURIComponent(project)}/stats/?stat=received&resolution=1h&since=${since}&until=${now}`;
      const errStats = await fetchSentryJson(errUrl, token) as Array<[number, number]> | Record<string, unknown>;
      // Try events-stats for errors; fallback to project stats shape
      let total = 0;
      if (Array.isArray(errStats)) {
        for (const [, c] of errStats) if (typeof c === 'number') total += c;
        errorRatePerMin = Math.round((total / (24 * 60)) * 100) / 100;
      } else {
        const evUrl = `${base}/organizations/${encodeURIComponent(org)}/events-stats/?project=${encodeURIComponent(project)}&statsPeriod=${window}&interval=1h&yAxis=count()&query=event.type:error&referrer=admin-observability`;
        const ev = await fetchSentryJson(evUrl, token) as { data?: Array<[number, Array<{ count: number } | number>]> };
        for (const [, buckets] of ev.data ?? []) {
          for (const b of buckets ?? []) {
            const v = typeof b === 'number' ? b : (b?.count ?? 0);
            if (typeof v === 'number') total += v;
          }
        }
        errorRatePerMin = Math.round((total / (24 * 60)) * 100) / 100;
      }
    } catch (e) {
      console.warn('[admin/observability] error rate fetch failed', e);
    }

    const payload: SentryStats = { p95LatencyMs, errorRatePerMin, source: 'sentry', window };
    return NextResponse.json(payload);
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/observability] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
