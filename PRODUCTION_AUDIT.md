# Production Audit — Chapel Hill Jobs Platform

Status: **IN PROGRESS** — Phase 1 of the production-readiness directive. No production schema changes, load tests or destructive operations have been performed. No secrets or credential values appear in this document.

Last updated: 2026-11-27

---

## 1. Scope and method

Read-only inspection of the existing Next.js job-search platform:

- `package.json` / `package-lock.json`
- `next.config.js`, `render.yaml`, `.env.example`, `.gitignore`
- `src/db/**`, `drizzle/**`
- `src/app/api/**`, `src/app/**` pages and layouts
- `src/lib/**`, `src/components/**`, `src/hooks/**`
- `scripts/**`, existing `docs/**`

Verification already performed during earlier work:

- `npm --prefix jobs_plateform run typecheck` passes.
- `npm run build` passes locally with existing dependencies.
- Deployed Vercel bundle was inspected without secrets: `NEXT_PUBLIC_NEON_AUTH_URL` was **not** baked into the build (`process.env` was empty in the client bundle).
- Deployed `GET /api/health/db` returned `503` with `Can't find meta/_journal.json file`, confirming the production build fell back to PGlite because `DATABASE_URL` was missing.
- Neon Auth trusted domain `https://jobs-plateform.vercel.app` has been added; `neon neon-auth domain list` confirms it.

---

## 2. Verified stack

| Area | Current state |
|---|---|
| Framework | Next.js `14.2.35`, App Router, mixed server/client components |
| Node engine | `26.x` (required by Vercel; `package.json` + root `package-lock.json` metadata) |
| npm config | `.npmrc` sets `legacy-peer-deps=true` because `@neon/auth@0.8.x` declares an optional Next `>=16` peer |
| Language | TypeScript, `tsc --noEmit` passes |
| Database | Neon PostgreSQL, authoritative source of truth |
| ORM | Drizzle ORM `^0.45.4`, Drizzle Kit `^0.31.11` |
| Drivers | `postgres.js ^4.1.1` with `DATABASE_URL`; PGlite `^0.6.0` local fallback |
| Auth | Neon Auth / Managed Better Auth; first-party session cookie bridge via `/api/auth/session` |
| Deployment | Vercel (primary observed target); `render.yaml` also present |
| Search | No Typesense integration yet; SQL `ILIKE` + client-side filtering |
| Cache | No Redis/server-side cache integration yet |
| Background jobs | No dedicated queue/worker; no schema outbox |
| Monitoring | Basic health endpoints and `console.error`; no Sentry/OpenTelemetry integration yet |

---

## 3. Database, schema and query audit

### 3.1 Connection management

- `src/db/index.ts:29-37` uses `DATABASE_URL` verbatim; there is no pooled-vs-direct URL selection in code. Pooled behaviour only happens if the operator supplies a Neon `-pooler` connection string.
- `src/db/index.ts:32-36` configures:
  - `max` from `DATABASE_POOL_MAX`, default `10` per process/isolate.
  - `idle_timeout: 20`.
  - `connect_timeout: 10`.
  - No `max_lifetime`, no `statement_timeout`, no explicit `ssl`/`sslmode`, no graceful `client.end()`.
- Production without `DATABASE_URL` correctly throws (`src/db/index.ts:40-45`), but the deployed site was built without the variable and fell back to the PGlite path during health checks.
- `db` is cached on `globalThis` only in development (`src/db/index.ts:51-55`); the migration/seed promise is cached in all environments (`src/db/index.ts:61-70`). This avoids duplicate init work inside one isolate but does not share connections across isolates.
- PGlite fallback (`src/db/index.ts:47`) is single-process and unsuitable for serverless multi-instance production.

**Risk:** connection exhaustion under serverless fan-out if `DATABASE_POOL_MAX` stays high per instance. Use Neon pooled URL and a low per-instance cap.

### 3.2 Schema

12 tables: `users`, `admin_roles`, `companies`, `jobs`, `applications`, `saved_jobs`, `blog_posts`, `reviews`, `messages`, `notifications`, `support_tickets`, `job_views`.

9 enums: `user_role`, `subscription_tier`, `job_type`, `experience_level`, `job_status`, `application_status`, `blog_status`, `ticket_status`, `ticket_priority`.

Key integrity constraints:

- `users`: unique `lower(email)`, unique `auth_id`.
- `companies`: unique `slug`.
- `jobs`: unique `slug`, `company_id NOT NULL`, `status DEFAULT active`.
- `applications`: **unique (`job_id`, `applicant_id`)** — correct database-level duplicate-application protection.
- `saved_jobs`: composite PK (`user_id`, `job_id`) — idempotent saves.
- 20 foreign keys with mostly `CASCADE` / `SET NULL` actions (`drizzle/0000_*.sql:163-182`).

Gaps:

- No `CHECK` constraints (rating range, score range, expiry after posting, salary format).
- No `updated_at` triggers; application code updates timestamps inconsistently.
- No row-level security; authorization is app-level in `src/lib/authz.ts`.
- `jobs_search_idx` GIN/tsvector exists (`src/db/schema.ts:218-221`) but **no query uses `@@`**; current search uses `ILIKE`.

### 3.3 Existing indexes

Already present and useful:

- `users`: `lower(email)` unique, `auth_id` unique, `role`, `company_id`.
- `companies`: `slug` unique, `industry`, `employer_id`.
- `jobs`: `slug` unique, `company_id`, `(status, posted_at)`, `category`, `location`, `type`, `experience_level`, GIN full-text.
- `applications`: `(job_id, applicant_id)` unique, `applicant_id`, `job_id`, `(company_id, status)`.
- `saved_jobs`: PK `(user_id, job_id)`, `user_id` (redundant with PK prefix).
- `blog_posts`: `slug` unique, `(status, published_at)`.
- `reviews`: `company_id`.
- `messages`: `(recipient_id, created_at)`, `(sender_id, created_at)`.
- `notifications`: `(user_id, read)`, `(user_id, created_at)`.
- `support_tickets`: `(status, created_at)`.
- `job_views`: `(job_id, created_at)`, `created_at`.

Missing FK-supporting indexes:

- `jobs.employer_id` (`src/db/schema.ts:193-195`)
- `saved_jobs.job_id` as a leading column (`schema.ts:275-277`)
- `blog_posts.author_id` (`schema.ts:300-302`)
- `reviews.user_id` (`schema.ts:325`)
- `messages.application_id` (`schema.ts:347-349`)
- `support_tickets.user_id` (`schema.ts:392`)
- `job_views.user_id` (`schema.ts:414`)

Redundant index: `saved_jobs_user_idx` duplicates the PK prefix `(user_id, job_id)`.

### 3.4 Slow / expensive query patterns

| Finding | Evidence | Impact |
|---|---|---|
| Unbounded full job feed | `src/app/jobs/page.tsx:19-24` selects every active job with full `description`, `requirements` and full company rows, then filters/sorts/paginates in JS (`src/app/jobs/job-listings.tsx:64-108`) | Large RSC payload, no SQL limit, indexes unusable for filters/sort |
| `ILIKE '%q%'` search | `src/app/api/jobs/route.ts:32-33,37` | Leading wildcard forces sequential scans; existing GIN tsvector index unused |
| Auth amplification | `getServerAuth()` → `getOrCreateUser()` (`src/lib/authz.ts:121`) repeats `SELECT users` + `SELECT admin_roles` (`src/db/users.ts:59-85`); client `/api/users/me` repeats them; no React `cache()` memoization | Duplicate queries per page/request |
| Application sort without matching index | `src/app/api/applications/route.ts:35-47,56-64` orders by `applied_at DESC` on `applicant_id` / `company_id` / no predicate | Sorts all matching rows before `LIMIT 200` |
| Saved-jobs sort | `src/app/api/saved-jobs/route.ts:15-21` orders by `created_at DESC` with no `LIMIT` | Unbounded growth |
| Over-fetch for "already applied?" | `src/app/jobs/[id]/page.tsx:123-143` fetches up to 200 joined application rows just to check one boolean | Heavy; a `SELECT 1 … LIMIT 1` suffices |
| Health probe | `src/app/api/health/db/route.ts:13-24` runs four `count(*)` full scans per call | Expensive if probed frequently |
| Full-row `SELECT` | `src/db/users.ts:61,70,79`, API mappers at `api/jobs/route.ts:46`, `api/applications/route.ts:40,57`, `api/saved-jobs/route.ts:16` | Over-fetch including JSONB/profile data |

No strict per-row N+1 query loops were found in request paths. Relations are declared (`src/db/schema.ts:428-479`) but never used via `db.query.*`.

### 3.5 Pagination and payloads

- `/api/jobs`: `limit`/`offset`, clamped 1–100; `count` is page length, not total; no cursor, ETag or cache headers.
- `/api/applications`: fixed `LIMIT 200`, no pagination parameters.
- `/api/saved-jobs`: no limit.
- Main `/jobs` page: client-side slice over the full preloaded array.

### 3.6 Transactions and concurrency

No `db.transaction(` calls exist. Unatomic sequences:

- `getOrCreateUser` claim/create (`src/db/users.ts:96-135`) can race between concurrent first logins.
- Application create (`src/app/api/applications/route.ts:96-139`) checks then inserts; double submission can race despite the unique constraint.
- Application timeline update (`src/app/api/applications/[id]/route.ts:64-106`) reads JSONB, appends in JS, writes back — lost-update risk.
- `seed()` and CLI truncate/reseed are not transactional.

### 3.7 Proposed index migration (not yet applied)

New `drizzle/0002_*.sql` should be generated through the existing Drizzle workflow. These are the query-driven candidates:

```sql
-- application list sorts (src/app/api/applications/route.ts)
CREATE INDEX CONCURRENTLY applications_applicant_applied_idx
  ON applications (applicant_id, applied_at DESC);
CREATE INDEX CONCURRENTLY applications_company_applied_idx
  ON applications (company_id, applied_at DESC);
CREATE INDEX CONCURRENTLY applications_applied_idx
  ON applications (applied_at DESC);

-- saved jobs (src/app/api/saved-jobs/route.ts)
CREATE INDEX CONCURRENTLY saved_jobs_user_created_idx
  ON saved_jobs (user_id, created_at DESC);
DROP INDEX CONCURRENTLY saved_jobs_user_idx;

-- frequent job filters combined with status + sort
CREATE INDEX CONCURRENTLY jobs_status_type_posted_idx
  ON jobs (status, type, posted_at DESC);
CREATE INDEX CONCURRENTLY jobs_status_experience_posted_idx
  ON jobs (status, experience_level, posted_at DESC);
CREATE INDEX CONCURRENTLY jobs_status_location_posted_idx
  ON jobs (status, location, posted_at DESC);

-- FK maintenance indexes
CREATE INDEX CONCURRENTLY jobs_employer_idx ON jobs (employer_id);
CREATE INDEX CONCURRENTLY saved_jobs_job_idx ON saved_jobs (job_id);
CREATE INDEX CONCURRENTLY blog_posts_author_idx ON blog_posts (author_id);
CREATE INDEX CONCURRENTLY reviews_user_idx ON reviews (user_id);
CREATE INDEX CONCURRENTLY messages_application_idx ON messages (application_id);
CREATE INDEX CONCURRENTLY support_tickets_user_idx ON support_tickets (user_id);
CREATE INDEX CONCURRENTLY job_views_user_idx ON job_views (user_id);

-- ILIKE substring search alternative (only if substring semantics are kept)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX CONCURRENTLY jobs_title_trgm_idx ON jobs USING gin (title gin_trgm_ops);
CREATE INDEX CONCURRENTLY jobs_description_trgm_idx ON jobs USING gin (description gin_trgm_ops);
CREATE INDEX CONCURRENTLY jobs_location_trgm_idx ON jobs USING gin (location gin_trgm_ops);
```

`CONCURRENTLY` cannot run inside Drizzle's transactional migrator, so these must be applied as a controlled one-off deployment step before the schema snapshot is regenerated. No index should be added without confirming actual query frequency and `EXPLAIN (ANALYZE, BUFFERS)` results in staging.

### 3.8 Duplicate implementations to consolidate

- Two job-feed implementations with different filter semantics: `src/app/jobs/page.tsx` (all rows, client-side filters) vs `src/app/api/jobs/route.ts` (SQL filters).
- Three job serializers: `jobs/page.tsx`, `api/jobs/route.ts`, `api/jobs/[id]/route.ts`.
- Two application serializers: `api/applications/route.ts` and local dashboard/employer page types.
- Dummy company/job data duplicated between `src/lib/data.ts` and `src/db/seed-data.ts`.

---

## 4. Architecture, deployment configuration and secrets

### 4.1 Verified runtime

- Next.js `14.2.35` pinned exactly; lockfile version 3.
- **App Router** only; no `pages/` directory.
- No `vercel.json`; deployment guidance exists only in docs.
- Node engine conflict:
  - `package.json` → `26.x`
  - `render.yaml` → `NODE_VERSION: 20`
  - `@types/node` → `^20`
  - older docs → Node 22
- `.npmrc` uses `legacy-peer-deps=true` because `@neon/auth@0.8.x` declares an optional Next `>=16` peer. This is a working workaround, not a resolved dependency alignment.

### 4.2 Deployment config

- `render.yaml` declares public Neon Auth URLs and `APP_BASE_URL` but **no** `DATABASE_URL`, storage secrets or `NEON_REALTIME_SECRET`; those must exist in the host secret store or startup/first request fails.
- No health-check path in `render.yaml`; no `output: 'standalone'`.
- Vercel currently has no committed deployment config. The deployed bundle was built without `NEXT_PUBLIC_NEON_AUTH_URL`, and `/api/health/db` showed that `DATABASE_URL` was also missing.
- `metadataBase` / OG URL is hard-coded to `https://chapel-hill-ltd.com` (`src/app/layout.tsx:34,38`), conflicting with `render.yaml` and `.env.example`.
- Git history previously contained `AUTH0_CLIENT_SECRET` / `AUTH0_SECRET` in tracked `render.yaml`; current working tree is clean but history requires rotation/scrubbing.

### 4.3 Environment variables (names only)

Hard-required by code: `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEXT_PUBLIC_NEON_AUTH_URL`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`.

Present locally / operational: `DATABASE_URL_UNPOOLED`, `NEON_ORG_ID`, `NEON_PROJECT_ID`, `NEON_BRANCH`, `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX`.

Empty locally or unused by code: `NEON_API_KEY` (CLI only), `NEON_AUTH_COOKIE_SECRET` (documented but not read), `NEON_BUCKET_NAME` (defaults `uploads`), `NEON_FUNCTIONS_URL` (unused), `GOOGLE_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_GENAI_API_KEY`.

Docs mention `SEED_DEMO_DATA` but no code reads it. `NEXT_PUBLIC_APP_URL` / `APP_BASE_URL` are localhost in the template and must be set per environment.

No startup env validation exists: `src/lib/neon-env.ts:15-24` fails at first use as a 500 rather than fail-fast.

### 4.4 Auth and session architecture

- Provider: Neon Auth / Managed Better Auth.
- Browser client: lazy dynamic import (`src/lib/auth-client.ts`), base URL from `NEXT_PUBLIC_NEON_AUTH_URL`, now with **no localhost fallback** in deployed builds.
- JWT upgrade: `resolveNeonJwt()` calls `/get-session?disableCookieCache=true` and reads the CORS-exposed `set-auth-jwt` header; SDK fallback uses `X-Force-Fetch`.
- Server verification: `jose` JWKS + issuer (`src/lib/neon-auth.ts`).
- First-party bridge: `POST /api/auth/session` verifies a JWT and sets httpOnly `chapelhill_session` (`SameSite=Lax`, `Secure` in production, 7-day lifetime); `DELETE` clears it without authentication.
- Server pages resolve auth in layouts via `getServerAuth()`; API routes require a Bearer JWT and do **not** accept the first-party cookie.
- Middleware checks only cookie **names**, not values (`src/middleware.ts:17-27`), and its matcher covers `/hilladmin` but not `/hilladmin/:path*`. Layouts perform real verification, so this is a defense-in-depth gap.

### 4.5 CSP / security headers

- `default-src 'self'`; `script-src` includes `'unsafe-eval'` and `'unsafe-inline'`; no nonces, `report-uri` or `report-to`.
- `connect-src` is build-time derived from Neon Auth / Realtime / storage env values; now includes `NEXT_PUBLIC_NEON_AUTH_URL` as well as `NEON_AUTH_BASE_URL`.
- Missing HSTS, Permissions-Policy, Cross-Origin-Embedder/Opener/Resource-Policy.
- `img-src` allows `picsum.photos`, but `images.remotePatterns` does not — config drift.

### 4.6 Secret management

- `.env*` ignored except `.env.example`; `.pem`, logs, `.vercel`, `.neon` ignored.
- No secret scanning or CI gate.
- `scripts/auth-proof.mjs` can print up to 700 chars of auth responses; must not be used with production credentials.
- Raw JWT is still exposed to browser JS by the auth provider and `set-auth-jwt` header — XSS would allow token theft.

---

## 5. API inventory, monitoring and application security

### 5.1 API routes

All 14 route files use `runtime = 'nodejs'`; all except `/api/auth/session` declare `dynamic = 'force-dynamic'`.

Public: `/api/jobs`, `/api/jobs/[id]`, `/api/services/status`, `/api/health/db`, `/api/neon/realtime`, `/api/neon/functions/hello`.

Authenticated by Bearer JWT: `/api/users/me`, `/api/users/sync`, `/api/neon/auth/verify`.

Capability/ownership protected: `/api/applications`, `/api/applications/[id]`, `/api/saved-jobs`, `/api/neon/storage`.

Session bridge: `/api/auth/session` (POST verifies JWT; DELETE is unauthenticated).

Shared gaps:

- **No rate limiting anywhere** — no 429, throttle or bot protection on auth, search, apply, sync, storage, AI or public probes.
- **No caching headers, ETag or `revalidate`** on any API response.
- **No Zod validation in any route** despite Zod being a dependency.
- Inconsistent error bodies: `{ error }` vs `{ ok: false, error }` vs `{ ok: true, ... }`; no request IDs or stable codes.
- `/api/health/db:41` returns raw `error.message` to unauthenticated callers.

### 5.2 Validation and availability risks

- `/api/jobs:38,41` casts `type` / `experience` to enums without allowlisting → malformed input causes 500.
- `/api/jobs:32-33` interpolates user text into `ILIKE '%…%'` without escaping `%` / `_` → wildcard injection and scan amplification.
- `/api/jobs/[id]:18` calls `decodeURIComponent` outside the `try` → malformed escape bypasses error handling.
- UUID parameters in applications/saved-jobs are not validated → DB error → 500.
- `/api/neon/functions/hello` is an unauthenticated outbound proxy with no timeout or cache.
- `/api/neon/storage` buffers the whole multipart body before checking the 10 MB cap; no MIME/magic-byte allowlist.
- AI server actions in `src/lib/actions.ts` have no quota, timeout or cache; one flow throws on failure.

### 5.3 Monitoring status

- `next.config.js:65-67` sets `compiler.removeConsole = NODE_ENV === 'production'`, stripping **all** server-side `console.error` calls. Production has effectively no server logs.
- No Sentry, OpenTelemetry, structured logger, uptime monitor, metrics pipeline, or alerting.
- `src/app/error.tsx:28` claims "Our engineering team has been notified", but only calls `console.error`; `global-error.tsx` does not log at all.
- `WidgetErrorBoundary` has no `componentDidCatch`; its retry only clears state without refetching.
- Real probes: `/api/health/db` (genuine DB check but four full `count(*)` scans) and `/api/services/status` (env-presence only, no connectivity).
- **Fake admin health UI**: `src/app/admin/components/system-health.tsx:9-14` hard-codes `85ms`, `99.98%`, `62%`, `78%`; `src/app/admin/api-status/page.tsx:17-30` uses static arrays; `src/app/admin/page.tsx:167-191` hard-codes KPIs. No live data is displayed.

### 5.4 Search implementation

Two divergent implementations:

1. **Actual UI path**: hero form → `?keyword=&location=` → `useUrlFilterState` → client-side filter/sort/page over the full `initialJobs` array loaded by `src/app/jobs/page.tsx`. `src/app/jobs/page.tsx` ignores `searchParams`.
2. **Unused API**: `/api/jobs? q=&location=&type=&experience=&limit=&offset=` with SQL filters and offset pagination. No application code fetches it.

Additional issues:

- `use-url-filter-state.ts:49` performs `router.replace` inside a `setValues` updater, which React may invoke more than once, causing duplicate navigations.
- URL writes are not debounced even though filter values are debounced 250 ms; with `force-dynamic`, typing triggers repeated server renders and full DB reads.
- Salary parsing relies on regex over free text; experience/date matching uses English substrings and client clock.
- `/api/jobs` returns `count: items.length` (page size), not total matches.

### 5.5 High-priority security issues

1. **Seeded admin claim**: `getOrCreateUser` claims an existing row by email (`src/db/users.ts:100-109`) and `seed-data.ts` seeds `admin@example.com` as admin; `seedIfEmpty()` runs in every environment (`src/db/index.ts:83-84`). A registrant with that email could inherit admin.
2. **Client-selectable privileged roles**: `syncUser` allows self-service `employer`, `recruiter`, `hiringManager` (`src/db/users.ts:46-51,163`), granting write/review capabilities. Admin is excluded, but the rest of the privilege surface is self-assigned.
3. **Public introspection/proxy endpoints**: realtime sealing, function proxy, service status and table counts are unauthenticated.
4. **Middleware name-only cookie check** and `/hilladmin/:path*` matcher gap.
5. **JWT in browser JS** plus permissive CSP → token-theft risk.
6. **No rate limiting**, **no production logs**, **fake health dashboards**.

---

## 6. Workflows, background jobs and tests

### 6.1 Real vs simulated workflows

Real, database-backed:

- Sign-up / sign-in / first-party session bridge.
- Profile provisioning and role sync.
- Public job feed and detail.
- Apply to job; view own applications.
- Employer applicant list and application status changes.
- Saved jobs.
- Object storage upload/download/delete.
- AI server actions (but unauthenticated — see security findings).

Simulated, toast-only, no persistence:

- **Employer post/edit/archive job** (`src/app/employer/jobs/new/page.tsx:154-164`, `jobs/page.tsx:120-146`); edit says "Feature not implemented".
- **Admin job management, moderation, users, settings, content editors** (`src/app/admin/**`); no `fetch(` calls anywhere under `src/app/admin`.
- **Employer settings/team/billing and company profile** (`src/app/employer/settings/**`, `company-profile/page.tsx`).
- **Candidate profile / resume upload** (`src/app/dashboard/profile/page.tsx`); `applications.resumeUrl` is never written.
- Blog, messages, analytics, financials, notifications and support pages use `DUMMY_*` data.

There is no runtime job CRUD endpoint anywhere: only `src/db/seed.ts` inserts jobs/companies/blog posts. A newly "published" job disappears on reload.

### 6.2 Data-integrity and authorization findings

| ID | Finding | Evidence |
|---|---|---|
| F-1 | Seeded admin/company rows can be claimed by email on first login | `src/db/users.ts:100-109`; `src/db/seed-data.ts:93,103-135`; `src/db/seed.ts:61-67,89-98`; credentials displayed at `src/app/hilladmin/page.tsx:18-19,122-136` |
| F-2 | No real job publish/edit/archive or moderation persistence | `employer/jobs/new/page.tsx:154-164`; `employer/jobs/page.tsx:108,139-146`; `admin/jobs/page.tsx:155,179-189`; `admin/moderation/page.tsx:59-112` |
| F-3 | Duplicate application is TOCTOU; concurrent submit returns 500 instead of 409 | `api/applications/route.ts:109-139,148-152`; unique index at `src/db/schema.ts:258` |
| F-4 | Application status/timeline read-modify-write has lost-update race and no transition validation | `api/applications/[id]/route.ts:14-28,64-106` |
| F-5 | Employer bulk reject fires unawaited requests and reports success immediately from stale state | `employer/applicants/page.tsx:186-221,305-314` |
| F-6 | AI server actions are unauthenticated and unbounded | `src/lib/actions.ts:24-86`; public `ai-support-widget.tsx:91` |
| F-7 | `/hilladmin` login page is blocked by middleware, so guests never see it | `src/middleware.ts:15,32-45`; `src/app/hilladmin/page.tsx:15-148` |
| F-8 | `jobs.expiresAt` never enforced; expired jobs remain applyable | `src/db/schema.ts:206`; `api/applications/route.ts:105-107`; job read paths filter only `status` |
| F-9 | Applications capped at 200 with no pagination | `api/applications/route.ts:35-47,56-66` |
| F-10 | Upload has no MIME allowlist, buffers before size check, and key ownership uses fragile prefix | `api/neon/storage/route.ts:34-59`; `src/lib/neon-storage.ts:23-31`; `src/lib/authz.ts:199-206` |
| F-11 | Public diagnostic endpoints expose infrastructure metadata | `api/health/db/route.ts:26-35`; `api/services/status/route.ts:23-53` |
| F-12 | Role/permission UI is fake but server re-checks protect data; employer shell shows "Post a New Job" to roles without `jobs:write` | `role-switcher.tsx:27-76`; `employer/settings/**`; `employer/employer-shell.tsx:83-86`; `authz.ts:58-64` |
| F-13 | Candidate browsing/profile pages are unprotected; safe today only because they render dummy data | `browse-candidates/page.tsx:40-41,174`; `candidate-profile/[id]/page.tsx:99-125`; `middleware.ts:15` |
| F-14 | Minor validation gaps: `decodeURIComponent` outside try, unvalidated UUIDs, saved jobs for inactive jobs, silent cover-letter truncation | `api/jobs/[id]/route.ts:18`; `api/saved-jobs/route.ts:55-92`; `api/applications/route.ts:93-95` |
| F-15 | Zero automated tests | No `*.test.*` / `*.spec.*` files, no test script/dependencies, no CI |

### 6.3 Search widget verification

The homepage widget itself is correct after the last change:

- `src/components/hero-search-form.tsx:16-26` sends `keyword` and `location`.
- `src/components/job-filters.tsx:27-52` defines those same keys.
- `src/app/jobs/job-listings.tsx:59-103` reads and applies them.

Remaining gaps:

1. `src/app/jobs/page.tsx:16` does not accept `searchParams`; the server loads all active jobs, so deep links are unfiltered until hydration and `PageHero` shows the unfiltered total.
2. `/api/jobs` still uses `q` instead of `keyword`; switching the UI to the API later would silently drop the term.
3. `ILIKE` wildcards are not escaped.
4. Home-page featured jobs still link to demo IDs that cannot be applied to.

### 6.4 Background jobs and tests

- No queue, worker, cron, scheduled task or transactional outbox exists.
- `src/ai/flows/sms-notification-flow.ts` is an empty stub.
- `ensureDb()` runs migrations and `seedIfEmpty()` inline on first request in production.
- No test or spec files exist; no Jest/Vitest/Playwright dependencies or CI workflow.
- Manual proof scripts exist (`scripts/smoke-test.ps1`, `auth-proof.mjs`, `realtime-check.ts`, `db-inspect.cjs`) but are not automated tests; `smoke-test.ps1` is stale (expects unauthenticated storage upload and PGlite in production), and `db-inspect.cjs` prints recent user rows without redaction.
- No load test exists. `docs/PRODUCTION_READINESS_AND_500_IMPROVEMENTS.md:5` explicitly states none was performed.

---

## 7. Consolidated risk register and implementation order

| Priority | Risk | Status |
|---|---|---|
| P0 | Vercel env vars missing (`DATABASE_URL`, `NEXT_PUBLIC_NEON_AUTH_URL`) | BLOCKED — user must set in Vercel; causes current `/jobs` 500 and login `Failed to fetch` |
| P0 | Production auto-seed + email-based admin claim | OPEN — security |
| P0 | Self-service privileged role assignment | OPEN — security |
| P0 | No production logging/monitoring/alerts | OPEN — incident blindness |
| P0 | No rate limiting on auth/apply/storage/public probes | OPEN — availability/abuse |
| P0 | Job publish/edit/archive and moderation are fake | OPEN — core product workflow not persisted |
| P0 | Concurrent duplicate application returns 500; timeline lost-update race | OPEN — data integrity |
| P0 | Unauthenticated AI server actions | OPEN — cost/abuse |
| P1 | Unbounded `/jobs` full-table read and per-keystroke RSC refresh | OPEN — scalability |
| P1 | `ILIKE '%…%'` bypasses existing FTS/GIN index | OPEN — search performance |
| P1 | Missing FK/sort indexes, redundant index | OPEN — DB performance |
| P1 | Fake admin health panels | OPEN — operators misled |
| P1 | No tests, no load test, no staging isolation | OPEN — no capacity claim permitted |
| P2 | Typesense / Redis / Inngest / Sentry integrations | NOT STARTED — credentials and free-tier budget pending |
| P2 | Next 14 / `@neon/auth` peer mismatch, Node/Render drift, git-history secrets | OPEN — maintenance/security |

Implementation order (controlled phases):

1. Fix production env configuration and remove production auto-seed/email-claim escalation.
2. Establish staging/production separation and real health endpoints.
3. Apply query-driven index migration and benchmark with `EXPLAIN (ANALYZE, BUFFERS)` in staging.
4. Move job filtering/pagination into SQL with one query vocabulary; debounce URL writes.
5. Add structured logging, Sentry and uptime/alerts before adding more features.
6. Add Redis cache-aside for public catalogue data only, with graceful degradation.
7. Add Typesense search + transactional outbox/background worker in staging.
8. Add Vitest/Playwright/k6 tests and produce a documented 1,000-user staging result.
9. Build the real admin performance dashboard from actual metrics.
10. Harden CSP, rate limits, uploads and CI gates.

No performance claim will be made without benchmark evidence.

---

## 8. Current readiness status

| Area | Status | Reason |
|---|---|---|
| Code builds/typechecks | READY | Verified locally |
| Homepage search widget | READY | Modernized and pushed in `d12d305`; correct `keyword`/`location` params |
| Neon Auth trusted domain | READY | `https://jobs-plateform.vercel.app` added |
| Vercel runtime env | BLOCKED | `NEXT_PUBLIC_NEON_AUTH_URL` and `DATABASE_URL` missing on deployed build |
| Database indexes | NEEDS ATTENTION | Audit complete; migration not applied/benchmarked |
| Search engine (Typesense) | NOT STARTED | No dependency or integration yet |
| Redis caching | NOT STARTED | No dependency or integration yet |
| Background jobs | NOT STARTED | No queue/outbox yet |
| Monitoring/alerts | NOT STARTED | No Sentry/OpenTelemetry/uptime integration yet |
| 1,000-user load test | NOT STARTED | No staging test result; no capacity claim permitted |

---

## 9. Tool selection under the approved budget

Decision from the project owner: **free tiers first; no paid plans without approval**.

Verified current official pricing/limits (checked 2026-11-27):

| Tool | Free tier | Production consideration | Official link |
|---|---|---|---|
| Upstash Redis | 250 MB, 500k commands/month, 10 GB bandwidth, 1 database | Pay-as-you-go $0.20/100k commands; Fixed from $10/month; Prod Pack +$200/month for SLA/HA | https://upstash.com/pricing/redis |
| Inngest | 50k executions, 500k events, 100k queue depth, 5 concurrent steps, 24h trace history | Pro from $99/month for production observability/higher limits | https://www.inngest.com/pricing |
| Sentry Developer | 1 user, 5k errors, 5M spans, 50 replays, 1 uptime monitor, 20 metric monitors, email alerts | Team from $26/month for unlimited users and integrations | https://sentry.io/pricing/ |
| Typesense Cloud | Free cluster available | Dedicated clusters priced by RAM/vCPU; HA and Search Delivery Network are paid and recommended for production | https://typesense.org/pricing/ |
| Grafana k6 | Open source, self-hosted | Cloud load generation optional; a local generator may itself be a bottleneck | https://grafana.com/docs/k6/latest/ |
| OpenTelemetry | Open source | Requires a metric/trace backend; Sentry or a managed OTLP endpoint can receive data | https://opentelemetry.io/docs/ |
| Better Stack | Uptime monitoring; check current plan before configuration | Independent external detection of outages | https://betterstack.com/ |
| pganalyze optional | Check current free tier | Postgres query intelligence; optional if `pg_stat_statements` plus app metrics are sufficient | https://pganalyze.com/ |

Principle: PostgreSQL remains authoritative. Redis, Typesense and search indexes must be reconstructible from it. No cache or search index may be treated as a source of truth.
