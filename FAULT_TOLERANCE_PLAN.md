# Fault-Tolerance Plan — Chapel Hill Jobs Platform

Goal: the platform keeps serving users (read traffic first, writes second) through
dependency failures — Redis outages, Neon cold starts/failovers, S3/Resend/Slack
blips, AI provider errors — instead of surfacing 500s.

Last updated: 2026-12-01
Status: **PHASES 1–5 IMPLEMENTED + VERIFIED** (see §11); automated drills and
local load test shipped; staging-scale drills and external alerting/uptime
remain operator tasks.

---

## 1. Principles

1. **PostgreSQL (Neon) is the only source of truth.** Redis, caches and search
   indexes are reconstructible; losing them must degrade features, never data.
2. **Fail open vs fail closed is a per-dependency decision**, recorded in §3 —
   not an accident of whatever the catch block happens to return.
3. **Every outbound call has a deadline.** A hung dependency costs one request
   its timeout budget, never a hung server.
4. **Degraded beats down.** A jobs page with slightly stale data beats a 500.
5. **Side effects must survive the response.** Anything the user was promised
   (application confirmation email, employer notification) is persisted first,
   delivered second.
6. **Resilience claims are tested**, not assumed — fault-injection drills in §8.

---

## 2. Current state (verified 2026-12-01)

### Already resilient — keep and protect
- **Rate limiting fails open** (`src/lib/rate-limit.ts`): Redis unset or erroring
  never blocks traffic. Wired into middleware and ~20 route/action call sites.
- **Redis client is nullable** (`src/lib/redis.ts`); callers handle `null`.
- **Sentry** wired for server/edge/client (`src/instrumentation.ts`,
  `sentry.*.config.ts`, `withSentryConfig` in `next.config.js`).
- **Lightweight DB health probe** (`/api/health/db`): `SELECT 1`, 503 on failure.
- **AI actions fail soft** (`src/lib/actions.ts`): missing key → skip; errors →
  degraded-but-valid payload; per-user rate limits.
- **Duplicate applications handled** (`api/applications/route.ts`): pre-check +
  `isPgUniqueViolation` → 409, not 500.
- **Error UI** exists (`app/error.tsx` with digest, `global-error.tsx`,
  `widget-error-boundary.tsx`).
- **DB init retries** (`ensureDb()` clears its cached promise on failure).
- **Production console stripping keeps `error`/`warn`** (`next.config.js:38`).

### Gaps (this plan's scope)
| # | Gap | Evidence |
|---|-----|----------|
| G1 | **No timeouts on any outbound call** — no `AbortController`/`signal` anywhere in `src/lib` or AI flows. Slack, Resend, Genkit, Upstash, S3 presign are all unbounded. | grep `signal|timeout` → only a comment match |
| G2 | **Fire-and-forget side effects are silently lost.** `void send...().catch(console.error)` in `api/applications/route.ts:224-253`, `api/applications/[id]/route.ts:128-131`, `api/job-inquiries/route.ts:207-218`. No outbox, no queue, no retry. | grep `void send` |
| G3 | **No retry/backoff for transient failures.** Neon cold-start (`57P01`/connection resets), Redis 429/5xx, S3 blips all surface as 500s. | no retry utility exists |
| G4 | **Read paths have no degraded mode.** If Postgres is briefly unavailable, `/jobs`, featured companies, etc. return 500 — no stale-cache fallback. | no cache-aside anywhere |
| G5 | **No transactions.** Audit §3.6: zero `db.transaction(` calls; timeline updates are read-modify-write (lost-update race). | `PRODUCTION_AUDIT.md` F-4 |
| G6 | **DB pool config lacks `statement_timeout` / `max_lifetime`**; pooled Neon URL not enforced in code. | `src/db/index.ts:32-36` |
| G7 | **Deploy config not failure-aware.** `render.yaml`: free plan, no `healthCheckPath`, Node 20 vs package.json 26; no `output: 'standalone'`; no graceful shutdown. | `render.yaml`, `next.config.js` |
| G8 | **No external uptime monitoring or alert routing.** Sentry free tier includes 1 uptime monitor — unused. | §5.3 of audit |
| G9 | **Env validation fails at first use**, not at boot. | audit §4.3 |
| G10 | **No tests, no fault drills.** Resilience behaviour is unverified. | audit F-15 |
| G11 | **API error responses carry no request ID**, making incident correlation manual. | inconsistent `{error}` shapes, audit §5.1 |

---

## 3. Fail-open vs fail-closed decision table

| Dependency | Used for | Policy | Rationale |
|---|---|---|---|
| Upstash Redis | rate limiting | **fail open** (already done) + **bounded 300 ms** | limiter outage must never lock users out |
| Upstash Redis | future cache-aside (§5.2) | fail through to Postgres | cache is an optimization |
| Neon Postgres | everything | **fail closed** with degraded read fallback (§5.2) | source of truth; cannot fake writes |
| Neon Auth | sign-in | fail closed (it *is* identity) + clear retry UI | cannot invent sessions |
| Resend (email) | notifications | fail closed on send, **persist for retry** (§5.3) | email is a promise |
| Slack | ops notifications | fail open, log + count | nice-to-have signal |
| Genkit/Gemini | recommendations, moderation | fail soft (already done) | features are advisory |
| S3 / Neon storage | resume upload/download | fail closed on write, presigned URLs are client-side after | uploads are user data |
| Neon Realtime | live activity bars | fail silent (UI already tolerates absence) | cosmetic |

---

## 4. Workstream A — Deadline and retry discipline (G1, G3, G6)

### A1. Shared resilience utilities — new `src/lib/resilience.ts`
- `withTimeout(promise, ms, label)` — wraps any promise with `AbortController`
  semantics where available, `Promise.race` where not.
- `fetchWithTimeout(input, init, { timeoutMs = 5_000, retries = 2 })` — thin
  wrapper over `fetch` adding `AbortSignal.timeout()`, exponential backoff with
  jitter, and retry only on network errors / 429 / 5xx (never 4xx).
- `withRetry(fn, { attempts = 3, baseMs = 200, maxMs = 2_000 })` — same backoff
  for non-fetch async calls.
- Retry budget rule: retries only for **idempotent** operations. Never wrap
  `POST /api/applications`-style inserts in `withRetry` (uniqueness already
  protects them; the client can retry safely on 5xx).

### A2. Apply the wrapper at every outbound boundary
| Call site | Timeout | Retries |
|---|---|---|
| `src/lib/slack.ts` | 3 s | 1 |
| `src/lib/email.ts` (Resend) | 5 s | 2 (see also §5.3 outbox) |
| `src/ai/*` Genkit flows | 15 s | 1 (fail-soft already) |
| `src/lib/redis.ts` callers (rate limit) | 300 ms hard bound | 0 — fail open |
| `src/lib/neon-storage.ts` / S3 presign | 5 s | 2 |
| `src/lib/neon-realtime.ts` | 3 s | 1 |

### A3. Database hardening — `src/db/index.ts`
- Add `statement_timeout: 10_000` (env-tunable), `max_lifetime: 4 * 60` minutes,
  `prepare: false` (required for Neon pooler compatibility).
- Prefer `-pooler` URL automatically when `DATABASE_URL` is a direct Neon URL and
  `DATABASE_FORCE_DIRECT` is not set.
- Document `DATABASE_POOL_MAX` guidance: serverless ≈ 3–5 per instance.

**Effort:** A1–A3 ≈ 1–2 days. Highest leverage per line of code.

---

## 5. Workstream B — Graceful degradation (G2, G4)

### B1. Degraded read paths for public pages
- New `src/lib/degraded.ts`: a tiny helper returning
  `{ data, degraded: boolean, staleForSec }`.
- Wrap public, hot reads: jobs feed (`src/app/jobs/page.tsx`), featured
  companies (`src/app/api/featured-companies/route.ts`), homepage sections.
- Behaviour on DB failure: serve last-good payload (in-memory + optional Redis)
  for up to 5 minutes; if none exists, render a friendly "temporarily
  unavailable" state (`src/components/shared/empty-state.tsx` pattern) — never a
  raw 500.
- Mark degraded responses with `X-Degraded: 1` header + Sentry breadcrumb so
  degradation is visible, not silent.

### B2. Cache-aside for public catalogue (Postgres stays authoritative)
- `getOrSet(key, ttlSec, loader)` in `src/lib/cache.ts` using the existing
  nullable Redis client; in-memory `Map` fallback when Redis is null.
- Keys: `jobs:feed:<filter-hash>` (60 s), `companies:featured` (10 min),
  `blog:list` (5 min). TTLs short — freshness is not the goal, survivability is.
- Writes to jobs/companies must bump (delete) the affected key — keep the list
  of write paths in the module.

### B3. Durable notifications — transactional outbox (G2)
- New table `notification_outbox` (id, channel, template, payload JSONB,
  status: pending|sent|failed, attempts, last_error, created_at) via a Drizzle
  migration.
- `enqueueNotification()` is called **inside the same transaction** as the write
  it belongs to (applications, inquiries, status changes).
- Delivery: a `src/app/api/cron/outbox/route.ts` endpoint (Vercel Cron or Render
  cron) drains pending rows with `withRetry`; rows failing 5 attempts → `failed`
  + Sentry alert. Idempotency: channel message-ID = outbox row ID.
- This replaces the `void send...().catch()` fire-and-forget calls with
  persisted, retryable work. Free-tier friendly (no Inngest required initially;
  the table is the queue).

### B4. Transactions and lost-update fixes (G5)
- Wrap multi-step writes in `db.transaction`: application create + outbox row
  (B3), timeline updates.
- Replace timeline read-modify-write with an atomic append:
  `UPDATE applications SET timeline_events = timeline_events || $1::jsonb` or a
  single-row insert pattern, eliminating the lost-update race (audit F-4).

**Effort:** B1–B4 ≈ 3–5 days. B3 is the single biggest data-integrity win.

---

## 6. Workstream C — Platform and deployment (G6, G7, G9)

1. **render.yaml**: add `healthCheckPath: /api/health/db`, align `NODE_VERSION`
   with the engines field, add all required env var names (values from the host
   secret store).
2. **`output: 'standalone'`** in `next.config.js` for the Render target (smaller,
   faster cold starts; fewer moving parts).
3. **Graceful shutdown**: in `instrumentation.ts` register
   `process.on('SIGTERM')` → stop accepting work, flush Sentry, close the
   postgres client; plus `unhandledRejection`/`uncaughtException` handlers that
   log + report before exit.
4. **Fail-fast env validation**: `src/lib/env.ts` validating required vars at
   boot (imported by `instrumentation.ts`), listing exactly which are missing —
   replaces first-500 diagnostics (audit §4.3).
5. **Neon settings**: enable autosuspend intentionally; document cold-start
   retry behaviour (A2 covers it). Verify PITR/backup policy for the branch;
   snapshot before every migration.
6. **Staging branch**: Neon branch + a second Vercel/Render service so fault
   drills (§8) never touch production.

**Effort:** ≈ 1–2 days.

---

## 7. Workstream D — Observability that proves resilience (G8, G11)

1. **Request IDs**: middleware generates `x-request-id` (reuse the CSP nonce
   plumbing pattern), API error responses include it, Sentry captures it as a
   tag. Fixes G11 and makes support tickets actionable.
2. **Sentry alerts**: route new-issue emails to the team; enable the free-tier
   uptime monitor against `/api/health/db` from an external network (Better
   Stack or Sentry Uptime) — independent detection of outages.
3. **Degradation metrics**: count `X-Degraded` responses, outbox failures,
   rate-limiter fail-opens (warn-once today → counter with periodic summary).
4. **Admin health panels from real data**: `/api/health/db` latency, outbox
   depth, Redis reachability, last degraded event — replacing the hard-coded
   `system-health.tsx` numbers (audit §5.3).

**Effort:** ≈ 1–2 days.

---

## 8. Workstream E — Verification and drills (G10)

| Drill | Method | Pass criterion |
|---|---|---|
| Redis down | remove Upstash creds in staging | sign-in and apply still work; limiter warn logged once |
| Redis hanging | proxy that accepts but never responds | p99 login page latency stays < 1 s (300 ms bound) |
| DB failover | Neon failover / restart compute | `/jobs` serves stale or friendly state, not 500; recovers automatically |
| AI provider error | invalid `GOOGLE_API_KEY` in staging | dashboards render, moderation UI shows configured-off message |
| Email failure | invalid Resend key | outbox rows go `failed` with alert; application submit still 201 |
| Duplicate submit | double-click apply (k6 or Playwright) | exactly one application row; second request 409 |
| Load test | k6 at target concurrency on staging | error rate < 1%, documented result in `docs/` |

Minimal automated safety net (Vitest): `resilience.ts` unit tests (backoff,
timeout), `isPgUniqueViolation` mapping, outbox drain idempotency, plus one
Playwright "apply to job happy path" e2e. CI runs typecheck + tests on PR.

**Effort:** ≈ 2–3 days.

---

## 9. Rollout order

| Phase | Contents | Outcome |
|---|---|---|
| 1 (quick wins) | A1, A2, A3, C4 env validation | every outbound call bounded; transient DB blips retried |
| 2 | B3 outbox, B4 transactions | user-visible side effects can no longer be lost |
| 3 | B1 degraded reads, B2 cache-aside | dependency outage ≠ user-facing outage |
| 4 | C1–C3, C5, C6 platform hardening | deploys fail healthily, staging exists |
| 5 | D observability + E drills and tests | resilience is measured and regression-proof |

Phases 1–2 are the fault-tolerance core; 3–5 raise it from "survives failures"
to "provably survives failures".

## 10. Explicit non-goals
- No paid tooling (Inngest Pro, Upstash paid tiers, Typesense HA) without
  approval — free tiers and the outbox table cover the requirements.
- No multi-region/HA topology: Neon and the host platform provide the
  redundancy; we add deadline, degradation and verification layers on top.
- Search (Typesense) is a separate plan; this plan only ensures its absence
  cannot cause outages.

---

## 11. Implementation status (2026-12-01)

### Shipped (typecheck ✓ · build ✓ · 22 unit tests ✓)

| Item | Where |
|---|---|
| A1 `withTimeout` / `fetchWithTimeout` / `withRetry` | `src/lib/resilience.ts` (+ `src/lib/__tests__/resilience.test.ts`) |
| A2 Slack bounded 3 s + 1 retry | `src/lib/slack.ts` |
| A2 Resend bounded 5 s + 1 retry | `src/lib/email.ts` |
| A2 Genkit calls bounded 15 s (fail-soft kept) | `src/lib/actions.ts` |
| A2 Redis bounded 300 ms, fail-open on hang | `src/lib/rate-limit.ts` |
| A3 `statement_timeout`, `max_lifetime`, `prepare:false`, low pool cap | `src/db/index.ts` |
| B3 Transactional outbox (schema + migration 0006) | `src/db/schema.ts`, `drizzle/0006_nasty_zeigeist.sql` |
| B3 Dispatcher + drain, 5-attempt budget | `src/lib/notifications.ts`, `src/app/api/cron/outbox/route.ts` |
| B3 Application/inquiry/status/job-posted notifications persisted | `api/applications`, `api/applications/[id]`, `api/job-inquiries`, `api/admin/jobs` |
| B4 Application + outbox writes in one transaction | `src/db/index.ts` `withTransaction` + routes above |
| B1/B2 Cache-aside with stale-on-error | `src/lib/cache.ts`; `/jobs` feed, `/api/featured-companies`, homepage breakdown |
| B2 Write-through invalidation | `api/admin/jobs` POST / PATCH / DELETE |
| C1 render.yaml `healthCheckPath`, Node 26 aligned, secret names | `render.yaml` |
| C2 Standalone output (opt-in `NEXT_STANDALONE`) | `next.config.js` |
| C3 Graceful shutdown + `unhandledRejection`/`uncaughtException` | `src/instrumentation.ts`, `src/db/index.ts` `closeDb` |
| C4 Boot-time env validation (fatal for DATABASE_URL in prod, warns for features) | `src/lib/env.ts`, `src/lib/__tests__/env.test.ts` |
| D1 Request IDs (`x-request-id` generated + echoed) | `src/middleware.ts` |
| D3 Degradation counters (fail-opens, degraded reads, outbox) | `src/lib/metrics.ts` |
| D4 Real health overview (DB latency, Redis ping, outbox backlog) + admin panel cards | `api/health/overview`, `admin/components/system-health.tsx`, `admin/page.tsx` |
| Cron schedule for the drain | `vercel.json` (daily on Hobby; hourly needs Vercel Pro - hourly BUILDS FAIL on Hobby) |
| E Unit safety net (Vitest) | `vitest.config.ts`, 3 test files, `npm test` |

Also shipped alongside (user request): already-authenticated visitors to
`/login` or `/register` resume their session and continue to their dashboard
(`src/hooks/use-auth-resume.ts`), re-bridging the first-party cookie first.

### Shipped in the second pass (2026-12-01, "implement all what's left")
- A3 leftover: **Neon pooler auto-preference** (`preferNeonPooledUrl`, escape
  hatch `DATABASE_FORCE_DIRECT`); migrations deliberately use the direct URL
- **Migration 0006 applied to the live database**; verified `notification_outbox` exists
- **`CRON_SECRET` generated** (32-byte hex) into git-ignored `.env`/`.env.local`
- **§8 drills made runnable**: `scripts/fault-drills.ps1`, **11 checks → 10 PASS
  + rate-limit SKIP; standalone burst proves 429 + Retry-After**; drills found
  and we fixed two real issues (PowerShell 5.1 UTF-8 reading; `$HOME` collision)
- **Load test made runnable**: `scripts/load-test.mjs`, **the first run caught a
  real cache bug** — raw drizzle rows in the cache aren't JSON-stable; `/jobs`
  now caches mapped JSON-safe `Job[]`; re-run **0.00% error rate**, recorded in
  `docs/LOAD_TEST_LOCAL.md` (local dev harness, not a capacity claim)
- Genkit 1.44 + `@opentelemetry` handled via `serverComponentsExternalPackages`
- E2E smoke in a real browser: jobs feed renders, no console errors, guest
  `/admin`→`/login?next=…`, guest `/login` unaffected, `/hilladmin` gated
- **`docs/NEXT_UPGRADE_PLAN.md`**: staged Next 15/16 migration closing the two
  critical advisories (measured: 14 param files, 15 searchParams files,
  React 19 sweep, `@neon/auth` peer, codemod + rollback)

### Remaining operator tasks
1. Add the generated `CRON_SECRET` to the Vercel project secrets (confirm the
   cron schedule; hourly needs Pro, daily is free-tier).
2. `npm run db:migrate` for environments that don't share this database.
3. Enable Sentry alert routing + one external uptime monitor on `/api/health/db`.
4. Neon branch for staging + run `scripts/load-test.mjs` there (no capacity
   claim until then); chaos drills in §8.
5. Next 15/16 migration per `docs/NEXT_UPGRADE_PLAN.md` (clears the 1 critical
   + 7 high remaining advisories; the zod advisory stays accepted unless
   Genkit ships zod-4 support).
