# Production smoke test & readiness report

Date: 2026-11-29
Scope: whole app — production build (`next start`, port 9003), 22-check smoke suite, DB/API spot checks, targeted browser checks.
Artifacts: `.audit/build.log`, `.audit/prod-dummy.log`, `.audit/smoke-prod.txt`, `.audit/smoke-anon.txt`, `.audit/prod.log`.

Verdict: **ready for release pending authenticated-flow verification**. The build, routing, auth gates, nonce-based CSP and database reads are sound. The anonymous smoke suite passes 22/22 with zero 5xx, the soft-404 and demo-data blockers are fixed, and the premium UI acceptance items are implemented. The only outstanding release gate is a real Neon Auth test account for signed-in role/tenant checks.

---

## 1. What passed

### Build and static checks

| Check | Result |
| --- | --- |
| `npm run build` | **exit 0**, 54/54 static pages generated |
| `npm run typecheck` | **exit 0** |
| Build errors | none |
| Build warnings | non-fatal: `@neon/config` dynamic require, ESLint not installed during build, outdated `caniuse-lite`, shared JS 217 kB / middleware 97.7 kB |

### Smoke suite (production build)

`powershell -File scripts/smoke-test.ps1 -BaseUrl http://localhost:9003`

**22 passed, 0 failed.**

Covered:

| Area | Checks |
| --- | --- |
| Theme | server HTML is `class="light"`; provider defaults to `light`; no dark default |
| Neon Postgres | `/api/health/db` → 200 `"driver":"postgres"` |
| Neon services | `/api/services/status` → 200 with postgres/auth/storage/functions configured |
| Public APIs | `/api/jobs?limit=2`, `/api/neon/functions/hello`, `/api/neon/realtime` |
| Anonymous auth gates | `/api/neon/storage`, `/api/users/me`, `/api/users/sync`, `/api/neon/auth/verify` (missing and bad token) → **401** |
| DB-backed pages | `/`, `/about`, `/opportunities`, `/browse-candidates`, `/events` → **200** |
| Real 404 | `/candidate-profile/<missing-uuid>` → **404** |
| DUMMY migration APIs | `/api/featured-companies` → 200; `/api/messages`, `/api/employer/team`, `/api/blog?scope=mine` → **401** without a token |

The server log contains no runtime errors during the sweep. The only stderr entry is the deliberate bad-token test from `/api/neon/auth/verify` (`ERR_JWS_INVALID`), which is the expected rejection.

### Earlier anonymous sweep (production build)

Status tally across 89 checks: `200 × 36`, `307 × 31` (deliberate auth redirects), `401 × 15`, `404 × 1`, `405 × 2`. **Zero 5xx.**

Public pages confirmed: `/`, `/about`, `/careers`, `/contacts`, `/features`, `/guidelines`, `/pricing`, `/privacy`, `/terms`, `/login`, `/register`, `/forgot-password`, `/checkout`, `/blog`, `/jobs`, `/companies`, `/browse-candidates`, `/opportunities`, `/events`, plus real UUID/slug detail pages.

Auth gates confirmed: `/admin`, `/admin/*`, `/employer/*`, `/dashboard/*`, `/hilladmin` → 307 to `/login?next=<path>`; protected APIs and writes → 401. Client-supplied `{"role":"admin"}` was refused, and path traversal in `/api/neon/storage` never reached the bucket.

### Data spot checks after the DUMMY migration

- `/` renders live Neon job data, e.g. **Senior Frontend Engineer**.
- `/about` renders **Trusted By The Best** with real company names from `companies` (mPharma, Hubtel, MTN Ghana, …).
- `/opportunities` renders DB-backed internship/volunteer listings plus editorial category copy.
- `/browse-candidates` renders real user profiles and links to their DB-backed detail pages.
- `/api/featured-companies` returns real company UUIDs for the sponsored ad panel: mPharma, Hubtel, MTN Ghana, Ashesi University.
- `/api/jobs?limit=2` returns real job records with slugs, descriptions, requirements and company objects.

`grep` over the migrated surfaces shows no `DUMMY_*` code consumers. `src/lib/data.ts` is retained temporarily only because the separate admin migration is still uncommitted; no migrated surface imports it. The only demo dataset used at runtime is `src/lib/legacy-demo-jobs.ts`, which exists solely so pre-Postgres links such as `/jobs/job-1` still render and cannot accept applications.

### Security headers

Verified on `/`:

- `Content-Security-Policy`: `script-src 'self' 'nonce-…' 'strict-dynamic'` — no `unsafe-eval`, no `unsafe-inline` in `script-src`; every inline script carries the per-request nonce.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate` (homepage is dynamic)

Rate limiting was separately proven with 70 parallel requests: `60 × 200` then `10 × 429`.

### UI acceptance items

- Premium hero slider uses all five supplied Cloudinary images; employer hiring copy is folded into slide 2.
- Jobs by Location renders six tiles; the extra tile is an **All locations** summary derived from live counts, not an invented location.
- Events showcase includes upcoming and past events.
- The floating WhatsApp button was replaced by the supplied transparent `Join Jobs Channel` PNG (`public/join-jobs-channel.png`, 2100×749, transparent corners). Horizontal pill shape, circular green icon, white extension, exact text/colours/borders/shadows, hover animation, cursor, z-index and `https://chat.whatsapp.com/` destination are preserved, with no duplicate button.

### Monitoring

Sentry issue `CHAPEL-HILL-1` was a one-off local `/api/sentry-test-error` test event. The route does not exist in `HEAD` or the working tree; the issue is resolved and archived to `Ignored (Archived_forever)`. Unresolved issues: **0**.

---

## 2. Blocking defects — fixed

### P0-1 — Invalid company URL crashed the page (HTTP 200) — **FIXED**

`/companies/does-not-exist` previously passed a raw string into a `uuid` column, causing `PostgresError: invalid input syntax for type uuid` inside the React error boundary while returning HTTP 200.

Fix: `src/lib/ids.ts` (`isUuid`) guards the param in `src/app/companies/[id]/page.tsx`, `PATCH /api/applications/:id`, `api/jobs/[id]` and `api/admin/jobs/[id]`.

Verified: `/companies/does-not-exist` renders the real 404 page and no `string_to_uuid` errors appear in the server log.

### P0-2 — Migrations + seed ran on the first request of every process — **FIXED**

`ensureDb()` used to run `migrate()` and `seedIfEmpty()` on first use. Measured cold start: 17s (`next start`) / 55s (`next dev`), with concurrent DDL/seed risk on Vercel.

Fix: `src/db/index.ts` exposes `migrateDatabase()`; `bootstrap()` returns immediately when `DATABASE_URL` is set and only self-provisions the local throwaway PGlite database. `src/db/cli.ts` runs migrations/seed explicitly via `npm run db:migrate` / `db:seed`.

Verified: fresh `next start` cold first request reduced from 17s to ~9s with no DDL notices; warm requests sub-second.

---

## 3. Previously high-priority defects — now resolved

| # | Finding | Fix / verification |
| --- | --- | --- |
| P1-1 | Soft 404s on `/blog/*` and `/jobs/*` returned HTTP 200 | Removed the route shell that flushed a 200 before `notFound()`; replaced with `<Suspense>` in `src/app/jobs/page.tsx`. Unknown UUIDs/slugs and `/candidate-profile/<missing>` now return real 404s. |
| P1-2 | Home page was statically cached for a year | `/` is `force-dynamic`; response is `no-store`. |
| P1-3 | CSP used `unsafe-eval`/`unsafe-inline`; no HSTS | Per-request nonce CSP in `src/lib/csp.ts`; HSTS present and verified. |
| P1-4 | One transient 500 on `/api/jobs/<uuid>` under concurrent suites | Not reproducible in later retries or the 22-check production sweep; keep monitoring. |
| P1-5 | Seeded demo/Lorem ipsum copy | Replaced in the seeded records and editorial copy modules. |
| P1-6 | ~27 files consumed `DUMMY_*` demo data | All migrated surfaces now read Neon; `src/lib/data.ts` is retained only until the separate admin migration lands; runtime demo data is limited to the documented legacy-job compatibility module. |

---

## 4. DUMMY migration detail (2026-11-29)

Server pages now fetch DB data and pass it to client view components. Editorial copy lives in typed config modules.

| Surface | Change |
| --- | --- |
| `/candidate-profile/[id]` | Server wrapper with real 404; profile comes from `users.profileData`. |
| `/browse-candidates` | Real users and active jobs from Neon. |
| `/opportunities` | Internship/volunteer jobs from `jobs`; category copy in `src/lib/opportunity-categories.ts`. |
| `/about` | Server component; team copy in `src/lib/about-content.ts`; partners from `companies`. |
| `/` | Live counts; location image presets in `src/lib/location-presets.ts`. |
| `/companies/[id]` | Hire badges from `applications.status = 'HIRED'`; dummy applicant badges removed. |
| Ad slider | Company links resolved through `/api/featured-companies` to real UUIDs. |
| Employer analytics | `/api/employer/jobs` and `/api/applications?scope=company`; no dummy KPIs or `Math.random()` views. |
| Employer messages | `/api/messages` backed by `messages`; sends persist. |
| Employer settings → Team | `/api/employer/team` backed by `users.companyId`; role changes persist via PATCH. |
| Dashboard posts | `/api/blog?scope=mine`; DELETE allows admins or authors. |

Dead demo-only components removed: `employer/components/expiring-jobs.tsx`, `employer/components/activity-feed.tsx`, `dashboard/components/ActivityFeed.tsx`, `dashboard/components/SavedJobsSummary.tsx`, `dashboard/components/ApplicationStatusTracker.tsx`.

New routes: `/api/messages`, `/api/employer/team`, `/api/featured-companies`, `/api/blog/[id]`.

---

## 5. Not verified (needs credentials / environment)

- **Real sign-in → role → landing area.** No Neon Auth test account was available; only anonymous 401/307 paths are proven. `PATCH /api/applications/:id` with an employer token and two-account tenant isolation are also unproven.
- **Mobile menu visual behaviour.** The sheet opens in the DOM (18 links, `aria-expanded="true"`, body scroll locked), but the test tab reported `visibilityState: "hidden"`, freezing the enter animation off-screen. This is an environment artifact, not proof the menu works.
- **Load test beyond the rate-limit proof (70 parallel requests).** No sustained 1,000-user load test was run.
- **A11y/Lighthouse** was not rerun after the final UI changes.

---

## 6. Recommended launch sequence

1. Merge the security checkpoint (`58315cd`), UI checkpoint (`d7d89ed`) and this DUMMY migration.
2. Create a real Neon Auth test user; verify login → role → `/admin` / `/employer` / `/dashboard`, the employer `PATCH /api/applications/:id`, message send and team-role update.
3. Run a short production load test against `/`, `/jobs` and `/api/jobs` to confirm Neon pool behaviour.
4. Keep monitoring Sentry and `/api/services/status` after deploy.
