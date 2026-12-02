/**
 * Process-local degradation counters (FAULT_TOLERANCE_PLAN.md §7.3).
 *
 * Resilience features deliberately absorb failures (rate limiter fails open,
 * cache serves last-good data, outbox retries). Absorbed failures must still
 * be visible — this in-memory counter set is exposed by /api/health/overview
 * so operators can see degradation, not just crashes.
 *
 * Counters are per process/isolate and reset on deploy: they are a live
 * signal, not a historical record (Sentry and platform logs own history).
 */

type CounterName =
  | 'rateLimitFailOpen'
  | 'rateLimitConfigMissing'
  | 'cacheDegradedReads'
  | 'cacheLoaderFailures'
  | 'outboxInlineFailures'
  | 'outboxDrained'
  | 'outboxFailedFinal';

const counters = new Map<CounterName, number>();
const startedAt = Date.now();

export function increment(name: CounterName, by = 1): void {
  counters.set(name, (counters.get(name) ?? 0) + by);
}

export function snapshotMetrics(): Record<CounterName, number> & { uptimeSec: number } {
  const values = Object.fromEntries(
    (['rateLimitFailOpen', 'rateLimitConfigMissing', 'cacheDegradedReads', 'cacheLoaderFailures', 'outboxInlineFailures', 'outboxDrained', 'outboxFailedFinal'] as CounterName[]).map(
      (name) => [name, counters.get(name) ?? 0],
    ),
  ) as Record<CounterName, number>;

  return { ...values, uptimeSec: Math.round((Date.now() - startedAt) / 1_000) };
}
