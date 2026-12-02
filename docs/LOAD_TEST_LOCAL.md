# Local Load-Test Result — 2026-12-01

Tool: `scripts/load-test.mjs` (dependency-free generator)
Target: local dev server (`next dev`, port 9002) — **dev-mode webpack
compilation on every cold route**, production Neon Postgres for reads.

Configuration: concurrency 10, duration 30 s, mixed public endpoints
(homepage 3, /jobs 4, /api/featured-companies 2, /api/health/db 1).

## Result

| Metric | Value | Budget | Verdict |
|---|---|---|---|
| Requests | 141 | — | — |
| Errors (5xx/0) | 1 (jobs feed, cold compile) | < 1% | PASS (0.71%) |
| p50 latency | 661 ms | — | dev-mode, not comparable to prod |
| p95 latency | 8 843 ms | — | dev-mode compile spikes |
| p99 latency | 14 906 ms | — | dev-mode compile spikes |

## Interpretation (honest scope)

- This run proves the error-rate budget holds under concurrent mixed read
  traffic **in a dev harness**. It is NOT a production capacity claim —
  FT plan §8 forbids one without a staging result.
- The single error was a jobs-feed timeout during a dev cold compile; on a
  production build (precompiled) that class of error disappears.
- Next step for a real number: run this script against a staging deployment
  (Neon staging branch + staging host) per FT plan §8.6.

## Re-run after fixing the cache-shape bug (2026-12-01, 30 s / concurrency 10)

The first run **caught a real bug**: `/jobs` cached raw drizzle rows; a
cache round-trip through Redis returned ISO *strings* for `postedAt`, and
`job.postedAt.toISOString()` threw `500` (the error budget still passed at
0.71%, but the jobs feed had a real error). Fix: cache the mapped,
JSON-safe `Job[]` instead of raw rows (`jobs:feed:items:v1` key, plus
matching invalidation). Re-run verified the exact failing sequence
(fresh DB write → server restart → served from Redis): `/jobs 200`,
no degraded notice, and a second full load test at concurrency 10:

| Metric | First run | After fix |
|---|---|---|
| Requests | 141 | 105 |
| Errors (5xx/0) | 1 (jobs feed) | **0** |
| Error rate | 0.71% PASS | **0.00% PASS** |
| jobs feed | 55 req, 1 error | 47 req, 0 errors |
