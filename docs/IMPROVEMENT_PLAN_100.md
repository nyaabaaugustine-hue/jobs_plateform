# Improvement Plan — 100 Items (2026-12-03)

Owner: @architect (Staff Tech Lead & Orchestrator). Delegated to Orca bots by lane.
Source: PRODUCTION_AUDIT.md + docs/PRODUCTION_READINESS.md + runtime verification on 2026-12-03.

## Ground rules

- Every item is owned by exactly one bot; do not start work outside your lane without telling @architect.
- Work on branch `plan/100-<lane>` off `abenaappiah2026-stack/jobs-plateform-readiness`.
- Each item needs: code + `npm run typecheck` + `npm test` green + a one-line evidence note (file:line) in your reply.
- **Wave 1 (items 1–52) first.** Wave 2 (53–100, features) is dispatched only after Wave 1 lands — do not start Wave 2 yet.
- The dev server runs at http://localhost:9002 (`npx next dev --webpack`; plain `npm run dev`/Turbopack is broken here — that is item 3).
- Never print or commit secrets; `.env`/`.env.local` exist locally and stay untracked.

## Bot lanes and Wave 1 assignments

### @backend — Data & APIs (17 items)
| # | Item |
|---|---|
| 1 | 🔴 Raise rate-limiter Redis timeout (300ms budget vs 2.7s real latency → always fails open) — `src/lib/resilience.ts:39` |
| 5 | 🔴 Job-expiry sweep cron (flip `status='archived'` when `expiresAt < now()`) |
| 6 | 🔴 Require session on `DELETE /api/auth/session` |
| 11 | Gate `db:migrate` demo seed behind `SEED_DEMO_DATA`; confirm-guard `db:seed --force` |
| 13 | Server-side pagination for `/jobs` (stop loading whole table) |
| 15 | Use GIN tsvector index: `@@ plainto_tsquery` with ILIKE fallback |
| 16 | Cursor pagination on `/api/jobs` |
| 17 | Remove hard `LIMIT 200` on applications — real pagination |
| 18 | Paginate saved-jobs and job-inquiries APIs |
| 19 | Apply pending index migration (application sort indexes, 7 FK indexes, drop redundant `saved_jobs_user_idx`) |
| 21 | `Cache-Control`/ETag on public APIs |
| 22 | Column-prune homepage/featured queries (stop full-row fetches) |
| 23 | Redis cache-aside for job catalogue (Upstash configured, unused for this) |
| 32 | Uniform Zod validation of every route param (UUIDs ad-hoc today) |
| 33 | Upload hardening: magic-byte MIME allowlist, streaming size check |
| 46 | API integration tests (401/403/200/409 paths) |
| 47 | k6 load test → documented 1,000-user staging result |

Wave 2 preview: 53 (job alerts via Resend+outbox), 54 (saved searches), 97 (Paystack), 98 (subscription quotas), 99/100 (premium listings), 86 (DSAR export/delete).

### @frontend — UI & Experience (9 items)
| # | Item |
|---|---|
| 3 | 🔴 Fix `dev` script: add `--webpack` (or `turbopack.root`) so `npm run dev` works fresh |
| 7 | 🔴 Replace dummy admin surfaces (financials, revenue-chart, notifications, activity-feed) with live data |
| 8 | Persist admin Stripe/Twilio/Google settings — or remove the fields |
| 9 | Delete dead/unimported components (job-insights, moderation-center, activity-feed) |
| 10 | Fix stale "project is on 14" comment in `src/instrumentation.ts` |
| 12 | Cloudinary timeout fallback placeholder + `minimumCacheTTL` |
| 14 | Accept `searchParams` on `/jobs` for server-side filtered deep links |
| 20 | Fix `use-url-filter-state` double `router.replace` inside `setValues` |
| 34 | Real Terms/Privacy pages (still `href="#"`), cookie consent, `security.txt` |

Wave 2 preview: 55–68 (job-seeker UI: one-click apply, status tracker, profile meter, notifications center, messaging), 70/74/76/78 (employer UI), 89–94/96 (SEO: sitemap, JSON-LD, OG images, RSS, WhatsApp share).

### @qa — Security & Testing (8 items)
| # | Item |
|---|---|
| 25 | 🔴 Rate-limit coverage: verify/fix the 29 unprotected routes (all `api/admin/**`, `users/me`, `cron/outbox`, `saved-jobs`) |
| 26 | 🔴 Require auth on AI server actions (`src/lib/actions.ts` still anonymous) |
| 27 | 🔴 Protect `/browse-candidates` + `/candidate-profile` (now real DB rows) |
| 28 | 🔴 Drop or admin-gate self-service `employer` role assignment |
| 29 | Close remaining email-claim vector in `getOrCreateUser` |
| 36 | Email verification, password reset, MFA on Neon Auth |
| 45 | Playwright e2e: register → login → browse → apply |
| 51 | Coverage thresholds on auth, jobs, applications |

Plus: adversarial verification pass over every Wave 1 item from the other bots (acceptance: exploit no longer works + tests prove it).

### @ops — Reliability & Delivery (15 items)
| # | Item |
|---|---|
| 2 | 🔴 Fix `predev` cleanup (keys off `BUILD_ID` which dev never has → corrupt `.next` bricks restarts) |
| 4 | 🔴 Commit the 2 untracked test files (`message-policy.test.ts`, `authz-boundaries.test.ts`) |
| 24 | Lighthouse CI budgets (LCP <2.5s, CLS <0.1, INP <200ms) |
| 30 | Nonce-based CSP; drop `unsafe-eval`/`unsafe-inline` in production |
| 31 | Add HSTS, Permissions-Policy, COOP/CORP headers |
| 35 | Pre-commit gitleaks hook + rotate history-exposed Auth0 secrets |
| 38 | Set `SLACK_WEBHOOK_URL` (only missing env) + Sentry→Slack alerts |
| 39 | External uptime checks on `/api/health/db` (Better Stack free tier) |
| 40 | Admin dashboard: p95 latency + error rates from Sentry (replace static KPIs) |
| 41 | Alert when outbox backlog exceeds threshold |
| 44 | Incident runbook + public status page |
| 48 | Branch protection + PR template + CODEOWNERS |
| 49 | `drizzle-kit` migration-drift check in CI |
| 50 | Staging environment (separate Neon branch) + post-deploy smoke test |
| 52 | Rollback runbook |

### @architect — Architecture & Integration (3 items + coordination)
| # | Item |
|---|---|
| 37 | Design structured JSON logs with request IDs; scope `removeConsole` to client only |
| 42 | Circuit breakers for Cloudinary/Upstash reusing `src/lib/resilience.ts` |
| 43 | Verify graceful `closeDb()` on SIGTERM + pool saturation metrics |

Plus: Wave 2 design specs (84 feature flags, 95 analytics, 83 moderation, 82 audit log), cross-lane integration review, and final acceptance of each wave.

## Wave 2 (53–100) — dispatched after Wave 1 acceptance

- **@backend:** 53, 54, 80, 86, 97, 98, 99, 100
- **@frontend:** 55–68, 69, 70, 71?, 74, 76, 78, 89–94, 96
- **@qa:** feature adversarial passes, 60, 67 verification
- **@ops:** 81, 82, 85, 87, 88, 95 infra
- **@architect:** 83, 84, 95, 73, 75, 77, 79 specs + integration

## Immediate add-ons (post-plan requests)

| # | Item | Status |
|---|---|---|
| 101 | Floating action dock sticks to the vertical middle of the viewport while scrolling (`floating-dock.tsx`: `top-1/2 -translate-y-1/2` instead of bottom-anchored) | ✅ Implemented in `C:\Users\ah\Desktop\c_works\chapelhill\jobs_plateform` 2026-12-03 — ⏳ mirror into this workspace's branch (file: `src/components/shared/floating-dock.tsx`) |

## Status board

| Wave | Status |
|---|---|
| Wave 1 (1–52) | Dispatched 2026-12-03 — in progress |
| Wave 2 (53–100) | Blocked on Wave 1 acceptance |
