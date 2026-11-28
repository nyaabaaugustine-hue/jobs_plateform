# Production smoke test & readiness report

Date: 2026-11-27
Scope: whole app — 46 page routes + 19 API routes, anonymous sweep against a **production build**, plus targeted browser checks.
Artifacts: `.audit/build.log`, `.audit/smoke-prod.txt` (production), `.audit/smoke-anon.txt` (dev), `.audit/prod.log`.

Verdict: **not yet production-ready, but the two blockers are now fixed** (see §2). The build, routing, auth gates and DB reads are sound; what remains is the soft-404/caching/CSP work in §3 and proving the authenticated flows.

---

## 1. What passed

### Build

| Check | Result |
| --- | --- |
| `npm run build` | **exit 0**, 60 routes emitted |
| `npm run typecheck` | **exit 0** |
| Build errors | none |
| Build warnings | 2 non-fatal bundler warnings (genkit → opentelemetry `require` cannot be statically extracted; `@neon/config` dynamic require) |

### Anonymous sweep, production build (`next start`, port 9003)

Status tally across 89 checks: `200 × 36`, `307 × 31` (all deliberate auth redirects), `401 × 15`, `404 × 1`, `405 × 2` (routes that only expose POST/DELETE). **Zero 5xx.**

Public pages — all 200 and rendering Neon data:

- `/`, `/about`, `/careers`, `/contacts`, `/features`, `/guidelines`, `/pricing`, `/privacy`, `/terms`, `/login`, `/register`, `/forgot-password`, `/checkout`, `/blog`, `/jobs`, `/companies`, `/browse-candidates`, `/opportunities`
- `/jobs/<uuid>` and `/jobs/<slug>` → "Senior Frontend Engineer" / mPharma
- `/companies/<uuid>` → MTN Ghana
- `/blog/<slug>` → "How to Write a CV That Passes ATS"
- `/jobs` server-rendered: 18 live jobs, 20 job links, pagination "1–10 of 18", `force-dynamic`

Auth gates (fail closed):

- `/admin`, `/admin/*` (15 routes), `/employer/*` (11), `/dashboard/*` (6), `/hilladmin` → all **307 to `/login?next=<path>`**
- `GET /api/applications`, `?scope=company`, `/api/saved-jobs`, `/api/users/me`, `/api/admin/overview`, `/api/admin/jobs`, `/api/employer/jobs` → **401 `{"error":"Unauthorized"}`** in 0.01s
- `POST /api/applications`, `POST /api/admin/jobs`, `PATCH /api/applications/:id`, `DELETE /api/jobs/:id` → **401**
- `POST /api/users/sync {"role":"admin"}` → **401** (client-supplied role escalation refused)
- `GET /api/neon/storage?key=../../etc/passwd` → **401**, never touches the bucket

Public APIs:

- `GET /api/jobs` → 200, 18 items; `?limit=3&q=engineer` → 200 filtered
- `GET /api/jobs/<uuid|slug>` → 200; unknown UUID → **404 JSON**
- `GET /api/blog` → 200; `GET /api/health/db` → 200 (postgres)
- `GET /api/neon/realtime`, `/api/neon/functions/hello`, `/api/services/status` → 200 metadata
- `/api/neon/auth/verify` without token → 401

Platform:

- Unknown path `/totally-unknown-route-xyz` → **404**
- Headers on `/`: CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
- `/terms` now 200 (was 404)
- Console: **zero errors/warnings** on `/jobs`, `/jobs/<uuid>`, `/companies/<uuid>`, `/login` in the production build (no hydration errors)

Latency (warm, production build): static `/` 0.06s; `/jobs` 0.6–0.9s; job detail 0.07s; `/companies/<uuid>` 1.8s; `/blog/<slug>` 8.5s on first hit then sub-second; APIs 0.01–1.6s.

---

## 2. Blocking defects — both fixed (2026-11-27)

### P0-1 — Invalid company URL crashed the page (HTTP 200) — **FIXED**

`/companies/does-not-exist` renders the error boundary: *"Something went wrong… Error ID 2417663359"* with **status 200** and a React #419 exception in the console.

```
PostgresError: invalid input syntax for type uuid: "does-not-exist"
code: 22P02, routine: string_to_uuid
query: select … from "companies" where "companies"."id" = $1 limit $2
params: [ 'does-not-exist', 1 ]        ← src/app/companies/[id]/page.tsx
```

The route passes the raw URL segment into a `uuid` column, so the "not found" path never runs. Any mistyped/shared company link is a crash, and monitoring/SEO see 200. Same pattern must be audited wherever a raw param reaches `eq(<uuid column>, param)` (admin job detail, employer job detail).

Fix applied: new `src/lib/ids.ts` (`isUuid`) guards the param in `src/app/companies/[id]/page.tsx` (→ `notFound()`) and in `PATCH /api/applications/:id` (→ 400). `api/jobs/[id]` and `api/admin/jobs/[id]` already had the guard.

Verified on the production build: `/companies/does-not-exist` renders "404 — Lost in the search?", no error boundary, no console exception, and zero `string_to_uuid` errors in the server log.

### P0-2 — Migrations + seed ran on the first request of every process — **FIXED**

`ensureDb()` → `bootstrap()` → `migrate()` **and** `seedIfEmpty()` on first use. Measured cold start (fresh `next start`, first request):

| | cold first request | second request |
| --- | --- | --- |
| `next start` | **17s** | 1.1s |
| `next dev` | **55s** | — |

On Vercel every new instance pays this and runs DDL/seed concurrently — a timeout and duplicate-seed risk (the seed is "if empty", migrations are not concurrency-safe).

Fix applied: `src/db/index.ts` now exports `migrateDatabase()`; `bootstrap()` returns immediately when `DATABASE_URL` is set (managed Postgres) and only self-provisions the local throwaway PGlite database. `src/db/cli.ts` calls `migrateDatabase()` + `seedIfEmpty()` directly, so `npm run db:migrate` / `db:seed` remain the deploy step.

Measured on a fresh `next start`: cold first request **17s → 9s**, no `CreateSchemaCommand` / `drizzle_migrations` notices in the log, warm second request 1.2s. The remaining ~9s is the Neon connection/TLS plus the first query, not migrations.

---

## 3. High-priority defects

| # | Finding | Evidence | Fix |
| --- | --- | --- | --- |
| P1-1 | Soft 404s: `/blog/does-not-exist` and `/jobs/<missing-uuid>` return **200** (the 404 UI does render client-side: "Lost in the search?") | `smoke-prod.txt`, browser confirms text but `responseStatus: 200` | Remove/scope the root `src/app/loading.tsx` so `notFound()` can set the status |
| P1-2 | Home page is statically prerendered and served `Cache-Control: s-maxage=31536000` (1 year) | `curl -I /` | Mark `/` dynamic or add `revalidate`; a job board must not cache its homepage for a year |
| P1-3 | CSP ships `script-src 'self' 'unsafe-eval' 'unsafe-inline'` in production; no HSTS | response headers | Drop `unsafe-eval`; move to nonce/hash for scripts; add `Strict-Transport-Security` |
| P1-4 | One transient `500` on `GET /api/jobs/<uuid>` (34s) during two concurrent suites; not reproducible in 5 retries | `smoke-anon.txt` | Re-test under load; if it recurs, check Neon pool/connect timeout |
| P1-5 | Seeded demo copy is live: MTN Ghana company description is *"Lorem ipsum dolor sit amet…"* | `/companies/<uuid>` | Replace seed copy before launch |
| P1-6 | ~27 files still read the bundled demo catalogue (`DUMMY_*`): about, blog list, companies list, browse-candidates, candidate-profile, home widgets, admin/employer tables, dashboard widgets | `docs/AUTH_AND_DATA_RULES.md` §6 | Migrate to the Drizzle models |

---

## 4. Not verified (needs credentials / environment)

- **Real sign-in → role → landing area.** No Neon Auth test account; only anonymous 401/307 paths are proven. `PATCH /api/applications/:id` with an employer token and two-account isolation are also unproven.
- **Mobile menu visual behaviour.** The sheet opens correctly in the DOM (`data-state="open"`, 18 links, `aria-expanded="true"`, body scroll locked), but the tab reports `document.visibilityState: "hidden"`, so the 500ms enter animation is frozen at `currentTime: 0` and the panel sits off-screen (`translateX(340px)`). That is an environment artifact — **not** evidence of the menu being broken, and not proof that it works.
- Visual/contrast review of these pages was not repeated; earlier audits are in `docs/UI_FIX_SUGGESTIONS.md`.
- No load test beyond two concurrent suites; no a11y/Lighthouse run.

---

## 5. Recommended order to launch

1. Guard UUID route params (P0-1) — ~10 lines, removes a crash + fake 200.
2. Move `migrate()`/`seedIfEmpty()` out of `ensureDb()` into `db:migrate`/deploy (P0-2).
3. Fix soft-404 status (P1-1) and homepage caching (P1-2).
4. Create a real Neon Auth test user, verify login → role → `/admin` and the employer `PATCH`; then tighten CSP (P1-3).
5. Replace demo/lorem copy (P1-5) and finish the `DUMMY_*` migration (P1-6).
