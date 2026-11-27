# Chapel Hill — Production Readiness Report & 500 Improvement Suggestions

Prepared: 27 November 2026
Scope: repository as it exists on disk (`main`, working tree with the Neon migration).
Method: static source inspection (`src/**`, `next.config.js`, `render.yaml`, `drizzle/**`, `package.json`, `docs/**`) plus route/schema inventory. **No deployment, no live traffic, and no load test were performed.** Every finding below is traceable to a file that was read unless explicitly labelled "general practice".

---

## 1. Verdict

> **Not production-ready. Do not accept public sign-ups or real payments yet.**

The platform is a well-structured, type-safe Next.js 14 application with a genuinely good security *foundation* (server-verified JWTs, a central capability matrix, per-user storage namespacing, DB-enforced constraints). What is missing is the **operational shell** around it: real payments, transactional email, rate limiting, tests, CI/CD, monitoring, and — most importantly — the public-facing pages still render **hard-coded dummy data** instead of the database.

**Readiness scorecard**

| Dimension | Score | Notes |
| --- | --- | --- |
| Architecture & code structure | 8 / 10 | Clear layering: `src/db`, `src/lib/authz`, `src/lib/neon-*`, App Router. |
| Type safety & build | 8 / 10 | `typecheck`/`build` are part of the workflow; strict TS. |
| Authentication | 7 / 10 | Strong server verification; weak session/edge policy, no MFA/reset/verify flows wired. |
| Authorization | 7 / 10 | Capability matrix is real and used; RLS absent, edge middleware only checks cookie presence. |
| Data layer | 6 / 10 | Good schema + indexes; no RLS, no backups/PITR evidence, seeds run in prod. |
| Payments / monetization | 1 / 10 | Checkout is a `setTimeout` that shows a success toast. |
| Email / notifications | 1 / 10 | No provider; contact form fakes success. |
| Testing | 0 / 10 | **Zero** test files in the repository. |
| CI/CD | 0 / 10 | No `.github/workflows`, no Dockerfile, no rollback path. |
| Observability | 2 / 10 | Health endpoints exist; no error tracking, no logs pipeline, `removeConsole` strips server logs. |
| Security hardening | 4 / 10 | CSP contains `unsafe-eval` + `unsafe-inline`; no rate limiting; unauthenticated helper route. |
| Frontend performance | 5 / 10 | Fonts/`next/image` used; many pages are fully client components. |
| Accessibility | 4 / 10 | ShadCN/Radix base helps; no audit, no skip links/landmarks evidence. |
| SEO | 4 / 10 | Global metadata only; no sitemap/robots/JSON-LD. |
| Legal / compliance | 2 / 10 | Terms/Privacy are `href="#"`; no consent, no DSAR flow. |
| **Overall** | **4.5 / 10** | **Beta / demo quality. Needs ~8–12 weeks of hardening (see suggestions) before a public launch.** |

---

## 2. Confirmed strengths (keep these)

| Area | Evidence |
| --- | --- |
| Server-side identity | [neon-auth.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/lib/neon-auth.ts) verifies Bearer JWTs via `createRemoteJWKSet` + `jwtVerify` against the Neon Auth JWKS and checks the issuer. |
| Session bridge | [auth-session.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/lib/auth-session.ts) resolves Bearer-then-cookie and **fails closed** (`null`) on error. |
| Central authorization | [authz.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/lib/authz.ts) is a single source of truth: `requireAuth` / `requireCapability` / `requireAdmin`, ownership checks, and a role→capability matrix. `syncUser` is documented to ignore client-supplied `role: 'admin'`. |
| Storage isolation | [api/neon/storage/route.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/api/neon/storage/route.ts) requires `storage:write`, namespaces keys as `u/<userId>/…`, rejects foreign keys with `403`, caps at 10 MB, issues 1-hour URLs. |
| Schema quality | [schema.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/db/schema.ts) has real enums, FKs with sensible `onDelete`, composite + GIN indexes, and unique constraints (email case-insensitive, `jobId+applicantId`). |
| Edge gate | [middleware.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/middleware.ts) redirects anonymous visitors away from `/admin`, `/employer`, `/dashboard`, `/hilladmin`. |
| Security headers | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` in [next.config.js](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/next.config.js). |
| No secrets in `render.yaml` | [render.yaml](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/render.yaml) now holds only public auth URLs + app URL. |

---

## 3. Confirmed blockers (ranked)

**P0 — must fix before any public traffic**

1. **Public pages render dummy data, not the database.** 33 files import from [`src/lib/data.ts`](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/lib/data.ts) (homepage, `/jobs`, `/companies`, dashboards, admin). The product does not actually show real jobs to real users.
2. **Production boot seeds demo data.** [`ensureDb()`](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/db/index.ts#L61-L85) runs migrations **and** `seedIfEmpty()` in every environment, inserting 24 users / 12 companies / 18 jobs on first use.
3. **Payments are simulated.** [checkout-form.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/checkout/_components/checkout-form.tsx#L118-L140) is a `setTimeout` + success toast; a card form collects data it never uses.
4. **Unauthenticated server proxy still exposed.** [`/api/neon/functions/hello`](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/api/neon/functions/hello/route.ts) performs an outbound fetch with no auth check.
5. **CSP is not a real CSP.** `script-src 'self' 'unsafe-eval' 'unsafe-inline'` in [next.config.js](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/next.config.js#L20-L32) neutralises XSS protection.
6. **No rate limiting anywhere.** Auth, contact, upload, job search and job posting are all unbounded.
7. **No transactional email.** The contact form ([contacts/page.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/contacts/page.tsx)) fakes success with `setTimeout`; no verification/reset mail exists.
8. **`removeConsole` strips ALL console output in production** (including server logs) — [next.config.js](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/next.config.js#L53-L55). You will be blind during incidents.

**P1 — required for an industry-standard launch**

9. Zero tests; no CI, no branch protection, no preview envs, no rollback. No Dockerfile.
10. No error tracking / structured logs / uptime alerts.
11. No RLS; all isolation is application code. No PITR/backup-test evidence.
12. No transactional-email, no background worker/queue.
13. Terms/Privacy are `href="#"`; no cookie consent, no DSAR export/delete.
14. No `robots.ts`/`sitemap.ts`/JSON-LD; `metadataBase` hard-coded to `chapel-hill-ltd.com` while env points at `onrender.com` — [layout.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/layout.tsx#L33).
15. Node `engines` pins 20 (EOL); Next 14.2.x is two majors behind.

**P2 — maturity**

16. Repo hygiene (`hello.ts`, `.modified`, `.idx/`, `.audit/`, PGlite data dir), dead code, no CHANGELOG/PR template/CODEOWNERS.
17. `/api/jobs` correctness: `count` is page length, `ilike` on an unindexed column, no cache/ETag.
18. Client-heavy pages; no bundle budgets, no Lighthouse gate.
19. AI flows have no quotas/cost caps/prompt-injection review.
20. Accessibility never audited.

Full itemised list follows. Existing audit: [PRODUCTION_READINESS.md](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/docs/PRODUCTION_READINESS.md). This document supersedes it and is additive.

---

## 4. Five hundred improvement suggestions

Legend: **[S#]** sequential IDs so you can paste them straight into a tracker. Items marked **(verified)** are grounded in a file read during this audit.

### A. Security & Authentication (1–60)

1. **(verified)** Replace the static CSP in `next.config.js` with a per-request nonce CSP generated in `middleware.ts`.
2. **(verified)** Remove `'unsafe-eval'` from `script-src` in production.
3. **(verified)** Remove `'unsafe-inline'` from `script-src` and move inline bootstrapping into nonce-tagged files.
4. Add `report-to`/`report-uri` so CSP violations are collected.
5. Add `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
6. Add `Cross-Origin-Opener-Policy: same-origin`.
7. Add `Cross-Origin-Embedder-Policy` / `Cross-Origin-Resource-Policy` as appropriate.
8. Add `Permissions-Policy` denying camera/mic/geolocation unless required.
9. Enable Trusted Types (`require-trusted-types-for 'script'`) once nonces land.
10. Enforce email verification before an account can post or apply.
11. Implement password reset via Neon Auth and rate-limit the reset endpoint.
12. Implement session revocation ("sign out everywhere") and shorter session lifetimes for admins.
13. Add TOTP/WebAuthn MFA for `platform:admin` and `users:manage` holders.
14. Step-up auth (re-prompt) before destructive admin actions.
15. Add account lockout / exponential backoff after repeated failed logins.
16. Log auth events (login, logout, failure, MFA change) with IP + user agent.
17. Detect impossible-travel / new-device sign-ins and notify the user.
18. Rotate the Neon Auth provider secret and store it only in the host secret manager.
19. **(verified)** Add `gitleaks`/GitHub secret scanning to CI; scan git history once.
20. Treat any previously committed secret as compromised and rotate it.
21. **(verified)** Require auth on `/api/neon/functions/hello` (or delete it — it is a debug proxy).
22. **(verified)** Gate `/api/neon/realtime` behind an operator/`platform:admin` check.
23. **(verified)** Add a rate limit to `/api/neon/storage` (per user, per minute).
24. **(verified)** Add AV/malware scanning on uploaded files before making them retrievable.
25. **(verified)** Allow-list MIME types on upload (PDF/DOCX/PNG/JPEG only) and reject the rest.
26. **(verified)** Sniff file magic bytes, not just the client-supplied `content-type`.
27. **(verified)** Reduce the storage signed-URL TTL from 1 hour to ≤ 15 minutes for sensitive files.
28. Add a per-user storage quota and total-bytes ceiling.
29. Strip EXIF/GPS metadata from uploaded images.
30. Serve user uploads from a separate origin/domain to avoid cookie/same-origin risk.
31. Add `Content-Disposition: attachment` for non-image downloads.
32. Add Subresource Integrity (SRI) for any third-party script.
33. Pin third-party scripts and add `crossorigin`/`referrerpolicy` attributes.
34. **(verified)** Replace the weak session-cookie-name check in `middleware.ts` with a signed-cookie/edge-verifiable check.
35. Add CSRF protection to any state-changing route that relies on cookies rather than Bearer tokens.
36. Set `SameSite=Lax/Strict` and `Secure` explicitly on session cookies.
37. Add bot protection (Cloudflare Turnstile/hCaptcha) on register, login, and contact.
38. Add a honeypot + time-on-form heuristic to public forms.
39. Add a WAF/CDN in front of the app (Cloudflare) with managed rules.
40. Add per-IP + per-user rate limits on `/api/jobs` search.
41. Add per-user limits on job posting and application submission.
42. Return `429` with `Retry-After` consistently on every limited route.
43. Add request-body size limits at the edge.
44. Reject non-`application/json` bodies on JSON endpoints.
45. Validate every request body with Zod at the boundary (system boundary rule).
46. Reject unknown/extra fields explicitly (`zod.strict()`).
47. Sanitize all user-generated HTML with a single allow-list (one DOMPurify policy).
48. Centralise URL validation for redirect targets (allow same-origin `?next=` only).
49. Never reflect user input into error messages returned to the client.
50. Add a generic error envelope with a correlation ID (no stack traces in prod).
51. Add `X-Robots-Tag: noindex` to private/admin routes.
52. Disable directory listing / source-map exposure in production builds.
53. Confirm `productionBrowserSourceMaps` is `false`.
54. Add `Cache-Control: no-store` on all authenticated responses.
55. Audit for IDOR on every `[id]` route (jobs, applications, candidates, companies).
56. Add object-level authorization tests for each `[id]` route.
57. Add an allow-list of `redirect` domains for any post-auth navigation.
58. Add a security.txt (`/.well-known/security.txt`) and a disclosure policy.
59. Commission an external penetration test before public launch.
60. Run `npm audit`/`osv-scanner` in CI and block on high/critical.

### B. Database & Data Layer (61–105)

61. **(verified)** Stop `seedIfEmpty()` from running in production; gate it behind `SEED_DEMO_DATA=true`.
62. **(verified)** Split bootstrap so production runs **migrations only**, never seeds.
63. Add a dedicated `db:seed:demo` command for staging/ephemeral environments.
64. Enable Postgres Row-Level Security on `users`, `jobs`, `applications`, `messages`, `saved_jobs`.
65. Create a least-privilege application DB role separate from the migration role.
66. Add RLS policies enforcing `user_id = current_setting('app.user_id')`.
67. Add a migration-review checklist to every PR touching `drizzle/**`.
68. Make migrations backward-compatible (expand/contract) to enable zero-downtime deploys.
69. Add an automated migration dry-run in CI against a throwaway database.
70. Add a `CHECK` constraint mirroring the salary/experience enums.
71. Add a `CHECK (rating BETWEEN 1 AND 5)` on `reviews`.
72. Add DB-level `updated_at` triggers instead of relying on the app.
73. Add a partial index for `jobs(status='active') ORDER BY posted_at`.
74. Add a composite index `applications(job_id, status)`.
75. Add a composite index `jobs(company_id, status)`.
76. Add an index for `support_tickets(job_id)` if tickets reference jobs.
77. Add a GIN trigram index (`pg_trgm`) to replace `ilike '%…%'` scans.
78. **(verified)** Use the GIN `jobs_search_idx` you already created — wire `/api/jobs` to `to_tsquery`.
79. Add `EXPLAIN ANALYZE` review for the top 10 queries; store the plans.
80. Enable query logging with slow-query thresholds (e.g. > 200 ms).
81. Use the pooled (`-pooler`) Neon connection string in serverless contexts.
82. **(verified)** Re-justify `DATABASE_POOL_MAX=10`; lower it per instance for serverless.
83. Add connection-count monitoring and alerting.
84. Enable Neon PITR and document the retention window.
85. Schedule nightly logical dumps to object storage.
86. **Test a restore** quarterly and record the RTO/RPO achieved.
87. Document the backup retention and deletion policy.
88. Add a `deleted_at` soft-delete column where auditability is required.
89. Define a retention policy for `job_views`, `messages`, and analytics rows.
90. Add a nightly job to expire `jobs` past `expires_at`.
91. Add a job to prune stale `notifications` and `job_views`.
92. Add uniqueness on `reviews(company_id, user_id)` to stop duplicate reviews.
93. Add `ON DELETE` semantics review for `messages.application_id` (currently `set null`).
94. Add `NOT NULL` where the domain requires it (e.g. `companies.rating` if always set).
95. Replace `integer` rating with a numeric type or enforce rounding rules.
96. Add `pg_stat_statements` and review the top consumers monthly.
97. Add a seed dataset that is clearly synthetic (no real-looking PII).
98. Add data anonymisation for any non-production restore.
99. Add a schema-change communication channel (migrations affect everyone).
100. Document the entity-relationship diagram and keep it in sync (`docs/blueprint.md`).
101. Add DB-level full-text search config for multi-language job content.
102. Add a `jobs.published_at` distinct from `created_at` for moderation flows.
103. Add `jobs.view_count` denormalisation with an index if the board needs popularity sorting.
104. Add optimistic concurrency (`version` column) on `applications` status changes.
105. Add a nightly integrity job (orphan FKs, duplicate slugs, negative scores).

### C. API Design & Server Correctness (106–145)

106. **(verified)** Fix `/api/jobs` `count` — return a real total (`count(*)` window) not `items.length`.
107. **(verified)** Add pagination metadata (`total`, `hasMore`, `nextCursor`) to `/api/jobs`.
108. Add cursor-based pagination for high-volume feeds.
109. Add `ETag`/`Cache-Control` (e.g. `s-maxage=60, stale-while-revalidate`) to read endpoints.
110. Add correlation IDs (`x-request-id`) generated at the edge and echoed in responses.
111. Standardise the error contract: `{ error: { code, message, requestId } }`.
112. **(verified)** Remove `console.error`-only handling; route to a logger with the request ID.
113. Add Zod validation for all query params on `/api/jobs` (reject bad `type`/`experience`).
114. **(verified)** Replace `type as typeof jobs.$inferSelect.type` casts with validated parsing.
115. Add a `limit` guard and reject `limit=0` semantics explicitly.
116. Add OpenAPI/`zod-to-openapi` docs generated from the schemas.
117. Add a `/api/v1` prefix or an explicit versioning strategy before public clients exist.
118. Add `Accept` negotiation and return `406` for unsupported types.
119. Add `OPTIONS` handling + CORS policy if any external client will call the API.
120. Add idempotency keys on `POST /api/applications` and any payment route.
121. Add `POST /api/jobs` (create) with `jobs:write` capability enforced server-side.
122. Add `PATCH /api/jobs/[id]` with object-level ownership checks.
123. Add `DELETE /api/jobs/[id]` (soft delete) with audit logging.
124. Add `POST /api/applications/[id]/status` for pipeline transitions with state-machine validation.
125. Add a documented application-status state machine (which transitions are legal).
126. **(verified)** Ensure `/api/applications/[id]` enforces `canManageApplication` on every verb.
127. Add a `/api/me/export` endpoint (DSAR data export).
128. Add a `/api/me` delete endpoint (right to erasure) with confirmation.
129. Add `GET /api/jobs/[id]` view-count increment that is idempotent per user per day.
130. Add `/api/companies` list/detail endpoints backed by Postgres.
131. Add `/api/saved-jobs` DELETE (unsave) alongside the existing add.
132. Add server-side input length limits on every text field.
133. Add response compression negotiation check (Next handles this; verify on the host).
134. Add a health endpoint that checks DB **and** auth **and** storage together (`/api/health/full`).
135. Make `/api/health/db` return `503` (not `200`) when the DB is down.
136. Add a `/api/health/ready` vs `/api/health/live` split for orchestrators.
137. Add route-level `runtime`/`dynamic` declarations consistently (some are missing).
138. Add `export const revalidate` where content is cacheable instead of `force-dynamic` everywhere.
139. Replace `force-dynamic` on `/api/jobs` with ISR + tag revalidation on job mutations.
140. Add a shared `json()` helper that always sets `content-type` and `no-store` where needed.
141. Add server-side feature flags read from env/db, not build-time constants.
142. Add a deprecation policy and `Sunset` header support for future API changes.
143. Add per-route timeouts so a slow dependency cannot hang a request.
144. Add abort-signal propagation to outbound fetches (Neon Auth, storage, Genkit).
145. Add a request-scoped logger context so all lines in one request correlate.

### D. Testing & Quality Assurance (146–185)

146. **(verified)** Add Vitest and write the first unit test — there are currently **zero** test files.
147. Unit-test `ROLE_CAPABILITIES` and `capabilitiesFor()` for every role.
148. Unit-test `canManageApplication()` for admin/jobseeker/employer/hiring-manager matrices.
149. Unit-test `ownsStorageKey()` including prefix-collision attacks (`u/<id>extra/…`).
150. Unit-test the Neon JWT verifier with a mocked JWKS (valid, expired, wrong-issuer, garbage).
151. Unit-test `getOrCreateUser()` idempotency and role preservation.
152. Unit-test `syncUser` ignoring a client-supplied `role: 'admin'`.
153. Unit-test the seed genrators in `seed-data.ts` for referential integrity.
154. Unit-test date/currency formatters (`GH₵`, timezones, locale).
155. Add API integration tests for `401` (no token), `403` (wrong capability), `200` (happy path).
156. Add an integration test that anonymous `GET /admin` redirects to `/login?next=/admin`.
157. Add an integration test proving a jobseeker cannot read another applicant's application.
158. Add an integration test proving an employer cannot read another company's applicants.
159. Add a contract test for `/api/jobs` response shape.
160. Add a test that `ensureDb()` does **not** seed when `SEED_DEMO_DATA` is unset.
161. Add Playwright for E2E: register → verify → login → browse → apply → track.
162. Add a Playwright E2E for employer: post job → view applicants → move pipeline stage.
163. Add a Playwright E2E for admin: moderation approve/reject.
164. Add a Playwright test asserting the checkout cannot "succeed" without a real PSP.
165. Add visual-regression snapshots for the homepage, job card, and dashboards.
166. Add an axe-core accessibility test in Playwright on the top 10 pages.
167. Add a Lighthouse CI budget job (LCP < 2.5 s, CLS < 0.1, INP < 200 ms).
168. Add a bundle-size budget test that fails CI on regression.
169. Add a test that no page renders `DUMMY_JOBS` once Postgres wiring lands.
170. Add MSW (Mock Service Worker) for deterministic API tests.
171. Add a test database strategy (ephemeral Neon branch or Testcontainers).
172. Add test fixtures/factories for users, jobs, applications.
173. Add a smoke test script that runs post-deploy against the real URL.
174. **(verified)** Extend `scripts/smoke-test.ps1` to assert real data and fail on dummy content.
175. Add mutation testing (Stryker) on the authz module.
176. Add a `test:watch` script and document it in the README.
177. Add coverage thresholds that block merges (authz ≥ 90%).
178. Add flaky-test detection (rerun suspicious failures, quarantine, track).
179. Add accessibility linting (`eslint-plugin-jsx-a11y`) to the lint step.
180. Add `eslint-plugin-react-hooks` and `@next/eslint-plugin-next` rules as errors.
181. Add TypeScript `noUncheckedIndexedAccess` and fix the fallout.
182. Add `noImplicitOverride`, `noFallthroughCasesInSwitch` to `tsconfig.json`.
183. Add a test that CSP headers are present on every response.
184. Add a test that protected routes set `Cache-Control: no-store`.
185. Add a documented QA checklist for manual pre-release verification.

### E. CI/CD, Release & DevOps (186–220)

186. **(verified)** Create `.github/workflows/ci.yml`: `npm ci` → lint → typecheck → build → test.
187. Add a `drizzle-kit check`/migration-diff gate to CI.
188. Add branch protection: required checks, linear history, no force-push to `main`.
189. Add a PR template with a security/rollback checklist.
190. Add `CODEOWNERS` for `src/lib/authz.ts`, `drizzle/**`, `render.yaml`.
191. Add preview deployments per PR (Render/Vercel preview or ephemeral Neon branch).
192. Add an ephemeral Neon branch per PR for integration tests.
193. Add a `Dockerfile` (Next `standalone` output, non-root user, `HEALTHCHECK`).
194. Add a `.dockerignore` to keep the image small.
195. Add a documented rollback procedure (previous image + backward-compatible migrations).
196. Add a "deploy" GitHub Environment with required reviewers for production.
197. Add blue/green or canary releases for the first risky migrations.
198. Add automated post-deploy smoke tests that roll back on failure.
199. Add a `CHANGELOG.md` auto-generated from Conventional Commits.
200. Add semantic-release or changesets for versioning/tags.
201. Add a `release` npm script that tags and notes.
202. Add a scheduled (nightly) dependency update PR job (Dependabot/Renovate).
203. Add Dependabot for GitHub Actions and npm with grouped updates.
204. Add a CI job that fails on `npm audit --audit-level=high`.
205. Add a CI job that verifies `render.yaml` contains no secret-looking values.
206. Add a CI job that checks the build for accidental `console.log` in server code.
207. **(verified)** Decide the real host and remove the `.onrender.com` placeholder from `render.yaml`.
208. Add infrastructure-as-code for DNS/CDN/WAF (Terraform or provider config).
209. Add a `staging` environment that mirrors production config.
210. Add environment-specific `.env` templates validated by CI.
211. Add a documented "definition of done" that includes tests and docs.
212. Add conventional-commit linting (`commitlint`).
213. Add a Husky/lint-staged pre-commit hook running lint + typecheck on changed files.
214. Add a pre-push hook for typecheck.
215. Add a license (or explicitly mark `private`/proprietary) and a `LICENSE` file.
216. Add `SECURITY.md` with a disclosure policy and contact.
217. Add `CONTRIBUTING.md` covering the branch/test/review workflow.
218. Add a `Makefile`/`justfile` for common tasks (dev, test, migrate, seed).
219. Add build caching (actions/cache, turbo/remote cache) to speed CI.
220. Add a "deployment freeze" process for risky windows.

### F. Observability & Reliability (221–260)

221. **(verified)** Scope or remove `removeConsole` — it currently strips ALL production console output including server logs.
222. Add Sentry (or OpenTelemetry) for server **and** browser errors with releases + source maps.
223. Add structured JSON logging with `requestId`, `userId`, `route`, `latencyMs`.
224. Add log levels and sample-rate noisy logs.
225. Add a logs pipeline (host log drain → Datadog/Logtail/Axiom).
226. Add uptime monitors for `/`, `/api/health/db`, `/api/services/status`.
227. Add alerting thresholds: 5xx rate, p95 latency, DB connections, error budget burn.
228. Add a status page for incidents.
229. Add synthetic canary checks that log in and fetch jobs every 5 minutes.
230. Add real-user monitoring (RUM) for Core Web Vitals.
231. Add error-budget/SLO definitions (availability 99.9%, p95 < 500 ms for reads).
232. Add distributed tracing (OTel) across DB + Neon Auth fetches.
233. Add DB query timing spans to identify slow endpoints.
234. Add a dashboard for the funnel (visit → register → apply → hire).
235. Add a dashboard for AI flow usage/cost.
236. Add alerting on Genkit/AI provider errors and rate limits.
237. Add alerting on storage upload failures.
238. Add alerting on webhook delivery failures (once payments exist).
239. Add a documented incident runbook (detect → mitigate → communicate → postmortem).
240. Add on-call rotation and escalation contacts.
241. Add RTO/RPO targets and verify them with a game day.
242. Add a "kill switch" for AI features, chat widget, and ads.
243. Add graceful degradation when Neon Auth is unreachable (clear error, not a 500).
244. Add timeouts + circuit breakers on all third-party calls.
245. Add retry-with-jitter on idempotent outbound calls only.
246. Add a queue/worker (pg-boss/Inngest/Neon cron) for email, moderation, re-ranking, backups.
247. Add dead-letter handling for failed background jobs.
248. Add idempotency for background jobs to survive retries.
249. Add a scheduled job to expire jobs and re-rank AI scores.
250. Add a scheduled job to send daily/weekly job alerts.
251. Add a scheduled job to aggregate company ratings from reviews.
252. Add a scheduled job to recompute `profileStrength`/`aiScore`.
253. Add a scheduled job to purge expired sessions/tokens.
254. Add a health check that verifies storage write+read round-trip.
255. Add a health check that verifies the AI provider credential.
256. Add error-tracking release tagging tied to git SHA.
257. Add source-map upload in the deploy step.
258. Add a "production read-only" break-glass mode.
259. Add capacity planning notes (expected RPS, DB size, storage growth).
260. Add a load test (k6/Artillery) for `/api/jobs` and the apply flow.

### G. Performance & Frontend Architecture (261–305)

261. **(verified)** Move data fetching from `src/app/page.tsx`, `/jobs`, `/blog` (currently `'use client'`) into server components.
262. **(verified)** Wire the homepage/job board to `/api/jobs`/Postgres instead of `DUMMY_JOBS`.
263. Add Server Components for the static shells and keep client islands small.
264. Add `loading.tsx` skeletons per route segment.
265. Add `<Suspense>` boundaries around slow data.
266. Add `next/image` `sizes` everywhere (many usages omit it).
267. **(verified)** Consolidate `images.remotePatterns` (Cloudinary + Unsplash) with what the CSP allows (`picsum.photos` mismatch).
268. Set `images.minimumCacheTTL` and prefer AVIF/WebP.
269. Replace any `<img>` with `next/image` where feasible.
270. Add `priority` only to the LCP image, never to all images.
271. Add explicit width/height or `aspect-ratio` to prevent CLS.
272. Lazy-load below-the-fold sections (`dynamic(() => import(...))`).
273. Move heavy charts (Recharts) behind dynamic imports.
274. Add `next/font` `display: 'swap'` and preload only used weights.
275. **(verified)** `Space_Grotesk` loads 5 weights — trim to those actually used.
276. Add a font-size-adjust / fallback metric to reduce font-shift CLS.
277. Add `useMemo`/`useCallback` only where profiling shows a win (avoid premature memo).
278. Audit React re-renders with the Profiler on dashboards.
279. Add `react-window`/virtualisation to long job and applicant lists.
280. Add pagination/infinite scroll instead of rendering hundreds of cards.
281. Debounce search input and cancel in-flight requests.
282. Add request deduplication for repeated client fetches.
283. Move state to the server (URL search params) for filters so pages are shareable/cacheable.
284. Add optimistic updates for save/apply actions.
285. Replace `setTimeout` fake latency in forms with real network states.
286. Add an app-wide global loader that reflects real pending requests (audit the current one).
287. Add prefetching for likely next routes (`<Link prefetch>`).
288. Add route-level code splitting checks via the bundle analyzer.
289. Set a JS budget per route and fail CI above it.
290. Remove unused Radix/UI components from the bundle (tree-shake audit).
291. Confirm `swcMinify` and modern JS targets produce the smallest plausible output.
292. Add `output: 'standalone'` for a smaller production image.
293. Add HTTP/2/3 + Brotli at the CDN.
294. Add cache headers for static assets with content hashes.
295. Add service-worker/PWA caching only after the manifest lands.
296. Add a manifest + maskable icons for installability (if mobile install matters).
297. Add an offline fallback shell.
298. Add `viewport`/safe-area handling for notched devices.
299. Add reduced-motion support (`prefers-reduced-motion`) for animations.
300. Add image placeholder blur data for large hero images.
301. Add a CSRF-free, aligned caching strategy for `/api/jobs` (ISR by tag).
302. Add SQL `LIMIT` and column selection (avoid `SELECT *`).
303. Add streaming SSR for dashboards that aggregate many queries.
304. Add parallel data fetching (`Promise.all`) in server components.
305. Add a performance regression dashboard (bundle size, LCP, TTFB trends).

### H. Accessibility & Inclusive Design (306–340)

306. **(verified)** Run axe on the top flows; there is no accessibility audit yet.
307. Add a keyboard-only walkthrough of register/login/apply.
308. Add a visible, first-in-DOM "skip to content" link.
309. Ensure a single `<h1>` per page and a logical heading order.
310. Add proper landmark roles (`header`, `nav`, `main`, `footer`).
311. Ensure every interactive element has an accessible name.
312. Add `aria-live` regions for toasts and async status.
313. Ensure the toast container is announced to screen readers.
314. Add focus trapping + focus restore in dialogs/sheets (verify Radix config).
315. Ensure focus is never lost on route change; manage focus on navigation.
316. Add visible `:focus-visible` styles that meet contrast.
317. Ensure colour contrast ≥ 4.5:1 for body text and ≥ 3:1 for large text.
318. Audit the light-theme token palette for contrast failures.
319. Ensure 44×44 px minimum tap targets on mobile nav.
320. Add `prefers-reduced-motion` respect for the hero slider/autoplay.
321. Add pause controls to any autoplaying carousel.
322. Add alt text to all meaningful images; `alt=""` for decorative ones.
323. Add captions/transcripts if any video is introduced.
324. Ensure form inputs are programmatically associated with labels.
325. Add `aria-describedby` for help text and errors.
326. Ensure error messages identify the field and how to fix it.
327. Add `aria-invalid` on failed fields.
328. Ensure colour is not the only status indicator (application states).
329. Add text alternatives for chart data (table or summary).
330. Make charts navigable/readable with a screen reader (aria + data table).
331. Ensure RTL-readiness (logical CSS properties) if MENA expansion is possible.
332. Ensure `lang` attributes are correct on all pages.
333. Add `autocomplete` attributes on auth/profile forms.
334. Ensure date pickers are keyboard- and screen-reader-operable.
335. Add an accessibility statement page.
336. Add automated CI accessibility checks (Pa11y/axe) on key routes.
337. Add a manual screen-reader test (NVDA/VoiceOver) before launch.
338. Ensure zoom to 200% does not break layout.
339. Ensure the app works at 320 px width.
340. Document the accessibility conformance target (WCAG 2.2 AA).

### I. SEO, Content & Discovery (341–370)

341. **(verified)** Add `app/robots.ts` — none exists.
342. **(verified)** Add `app/sitemap.ts` with dynamic job/company/blog URLs.
343. **(verified)** Drive `metadataBase` from `NEXT_PUBLIC_APP_URL` instead of the hard-coded domain.
344. Add per-route `generateMetadata` for jobs, companies, blog posts.
345. Add canonical URLs to every page.
346. Add `JobPosting` JSON-LD on job detail pages.
347. Add `Organization` JSON-LD on the homepage/company pages.
348. Add `BreadcrumbList` JSON-LD (the breadcrumb component exists).
349. Add `FAQPage` JSON-LD for the FAQ section.
350. Add dynamic OG images (`opengraph-image.tsx`) per job/company.
351. Ensure the OG image is 1200×630 and not the square logo.
352. Add `twitter:creator`/`twitter:site` where relevant.
353. Add `hreflang` if multi-region content is planned.
354. Add a real `404` page for unknown slugs with helpful links.
355. Ensure expired/closed jobs return `410` or a good "no longer available" page with similar jobs.
356. Add slug canonicalisation and redirect old slugs.
357. Add noindex to thin/dashboard/admin pages (with `X-Robots-Tag`).
358. Add `robots` meta for paginated pages to avoid duplicate content.
359. Add a blog RSS/Atom feed.
360. Add job feeds (RSS/XML) for aggregators.
361. Submit the sitemap to Google Search Console / Bing.
362. Add structured data validation to CI (schema.org validator).
363. Add internal linking between related jobs/companies/blog.
364. Add descriptive, keyword-aware titles (avoid duplication).
365. Add `meta description` per page (not one global description).
366. Add image `alt` that reflects search intent on job cards.
367. Add a content calendar and a "job of the day" SEO page.
368. Add server-rendered content for crawlers (avoid client-only rendering on key pages).
369. Add a news/blog taxonomy with category pages.
370. Add hreflang/canonical for the `.com` vs host-domain mismatch.

### J. Payments, Billing & Monetization (371–395)

371. **(verified)** Replace the simulated checkout with a real PSP (Stripe Checkout or Paystack).
372. **(verified)** Remove the client-side card form; never touch card data in your own DOM.
373. Create checkout sessions server-side with the price taken from the server, not the client.
374. Add webhook handlers for `checkout.session.completed`, `invoice.paid`, `subscription.deleted`.
375. Verify webhook signatures and make handlers idempotent.
376. Persist subscription state + entitlements in Postgres.
377. Enforce plan limits server-side (job posts, featured slots, candidate views).
378. Add proration and upgrade/downgrade flows.
379. Add dunning/failed-payment handling and emails.
380. Add invoices/receipts and a customer billing portal.
381. Add a refund/cancellation policy and the corresponding flow.
382. Add VAT/tax handling for Ghana (and any other jurisdiction).
383. Add idempotency keys on all payment mutations.
384. Add a "trial" concept if you plan to offer one.
385. Add coupon/promo-code support with server-side validation.
386. Add paywall gates in the API, not just the UI.
387. Add entitlement caching to avoid a DB hit on every request.
388. Add reconciliation: nightly compare PSP records vs your DB.
389. Add fraud/velocity checks on subscription attempts.
390. Add a test-mode PSP config for staging.
391. Add PSP webhook replay tooling for local dev.
392. Add a pricing experiment framework (behind a flag).
393. Remove the dead Stripe key field in admin settings or wire it securely.
394. Add a "billing" section to the account dashboard.
395. Add revenue reporting to the admin financials page from real data.

### K. AI / Genkit Features & Safety (396–420)

396. **(verified)** Add per-user quotas and cost caps to every Genkit flow.
397. **(verified)** Allow-list models and versions; block arbitrary model selection.
398. Add prompt-injection defenses: treat all job/candidate text as untrusted input.
399. Add server-side validation of AI moderation output before any decision is applied.
400. Keep AI moderation advisory (human-in-the-loop) and log the human decision.
401. **(verified)** Add cost/latency telemetry per flow.
402. Add timeouts and fallbacks when the AI provider is unavailable.
403. Add a deterministic fallback (rank by recency) when recommendations fail.
404. Add PII redaction before sending text to the model.
405. Add a data-processing agreement/record for the AI subprocessor.
406. Add AI-feature disclosure UI ("assisted by AI") where outputs are shown.
407. Add an appeal path for AI-flagged job postings.
408. Add evaluation sets + regression tests for recommendation quality.
409. Add guardrails against hate/harassment in generated text.
410. Add max-token/cost ceilings per request.
411. Add response caching for identical recommendation requests.
412. Add structured output schemas (Zod) for every flow.
413. Add versioning of prompts and models in source control.
414. Add an A/B test hook for recommendation strategies.
415. Add a human quality review loop for a sample of outputs.
416. Add an abuse limit on the AI support widget (per session).
417. **(verified)** Gate the AI support widget behind a feature flag.
418. Add an offline/no-AI degraded mode.
419. Add audit logging of AI inputs/outputs (with retention limits).
420. Add a kill switch that disables all AI features instantly.

### L. Email, Notifications & Messaging (421–440)

421. **(verified)** Add a transactional email provider (Resend/Postmark/SES).
422. **(verified)** Implement a real `/api/contacts` endpoint that persists to `support_tickets`.
423. Add verification emails on sign-up.
424. Add password-reset emails.
425. Add application-received / status-changed emails to candidates.
426. Add new-applicant emails to employers.
427. Add job-alert emails (daily/weekly digest) with unsubscribe.
428. Add a "hired" congratulation email (a UI toast exists; make it durable).
429. Add admin moderation notification emails.
430. Configure SPF, DKIM, DMARC on the sending domain.
431. Add an unsubscribe/preference centre.
432. Add email templates with a shared design system.
433. Add bounce/complaint handling via the provider webhook.
434. Add a send log with delivery status in Postgres.
435. Add rate limiting + suppression list for outbound email.
436. Add in-app notifications (table exists) surfaced in the header.
437. Add realtime in-app notification delivery (Neon Realtime).
438. Add SMS notifications behind a proper provider (Twilio) — the current flow is a placeholder.
439. Add WhatsApp notifications if the market expects it (a widget exists).
440. Add SMS/email opt-in consent capture.

### M. Legal, Privacy & Compliance (441–465)

441. **(verified)** Replace the `href="#"` Terms & Conditions with a real page.
442. **(verified)** Replace the `href="#"` Privacy Policy with a real page.
443. Add a cookie consent banner with categories (necessary/analytics/marketing).
444. Block non-essential cookies until consent is granted.
445. Add a cookie policy page.
446. Add a DSAR (data subject access request) export flow.
447. Add a "delete my account" flow with confirmation and grace period.
448. Add a data-retention schedule per table.
449. Add a subprocessor list page (Neon, email, payments, AI, CDN).
450. Add a DPA link and contact.
451. Add a security page describing controls.
452. Add a refund/cancellation policy page.
453. Add an accessibility statement (WCAG 2.2 AA target).
454. Add breach-notification procedure and templates.
455. Add a records-of-processing register.
456. Add purpose limitation + legal basis notes for each data field.
457. Add a data-minimisation review of `profile_data` jsonb (avoid over-collection).
458. Add age-gating / guardian consent if minors may register.
459. Add jurisdiction-specific requirements (Ghana Data Protection Act; GDPR if EU traffic).
460. Add PII redaction in logs and error reports.
461. Add encryption-at-rest confirmation and TLS 1.2+ enforcement.
462. Add a privacy-by-design review gate to the PR checklist.
463. Add a "trust centre"/legal hub page linking all policies.
464. Add versioned policy acceptance with timestamps.
465. Add a compliance owner and review cadence.

### N. Product / UX & Feature Depth (466–485)

466. **(verified)** Make `/jobs` filter results actually query Postgres, not `DUMMY_JOBS`.
467. **(verified)** Make `/companies` and company pages read from Postgres.
468. **(verified)** Make the seeker/employer/admin dashboards read real aggregates.
469. **(verified)** Wire `/admin/support` to the `support_tickets` table.
470. Add empty states everywhere (a shared `empty-state.tsx` exists — use it consistently).
471. Add error states with retry on every data view.
472. Add real loading skeletons per widget.
473. Add a saved-searches feature with alerting.
474. Add job-application withdrawal.
475. Add interview scheduling (calendar integration).
476. Add employer team members/roles.
477. Add candidate note/rating tooling for recruiters.
478. Add a company reviews submission flow (table exists, no UI).
479. Add messaging between employer and candidate (table exists).
480. Add file/attachment support in messages.
481. Add a public salary-insights page.
482. Add job categories/location hub pages for SEO + navigation.
483. Add a "similar jobs" module on job pages.
484. Add breadcrumb navigation consistently (component exists).
485. Add a mobile bottom nav audit (component exists — verify it covers the main flows).

### O. Developer Experience, Docs & Repo Hygiene (486–500)

486. **(verified)** Remove scratch files: `hello.ts`, `.modified`, `.audit/*.png` from the repo root.
487. **(verified)** Remove or gitignore `.pglite/` (local database data) and `.idx/`.
488. **(verified)** Remove `typecheck*.log`, `build*.log`, `dev*.log`, `npm-*-install.log` patterns.
489. **(verified)** Delete dead code: `src/admin/settings/page.tsx` (duplicate of `src/app/admin/settings`), `hero-slider.tsx` stub.
490. Add a `.nvmrc` pinning the Node major, and move `engines` to Node 22 LTS.
491. **(verified)** Upgrade Next.js 14.2.x to the current major, behind the test suite.
492. Add a `README` section documenting env vars, scripts and the auth model.
493. Add an architecture doc/diagram that matches `docs/blueprint.md`.
494. **(verified)** Add startup env validation (`src/lib/env.ts` + Zod) so misconfig fails fast and loudly.
495. Add ESLint config enforcement (currently `next lint` only, not wired into CI).
496. Add Prettier + an `.editorconfig` for consistent formatting.
497. Add a `docs/runbook.md` for operational tasks (migrations, restores, incidents).
498. Add a "known limitations" section to the README so demos are honest.
499. Add a decision log (ADR) folder for major choices (Neon Auth, PGlite fallback, Genkit).
500. Add a quarterly review ritual: re-run this audit and re-score each dimension.

---

## 5. Suggested execution order (90-day shape)

**Weeks 1–3 — make it real and safe**
Items 1–8 (real data paths), 61–62 (no prod seeding), 221 (logging), 341–343 (SEO basics), 486–489 (hygiene), 146 (first tests).

**Weeks 4–6 — make it launchable**
Items 9–16 (CSP/MFA/verification), 106–113 (API correctness), 186–196 (CI/CD + rollback), 371–378 (payments), 421–425 (email), 441–446 (legal).

**Weeks 7–9 — make it observable and hardened**
Items 222–250 (observability + jobs), 261–267 (server components + real data), 306–320 (a11y), 23–29 (upload hardening), 51–59 (rate limits/WAF/pen test).

**Weeks 10–12 — make it grow**
Items 269–305 (performance budgets), 344–369 (SEO depth), 396–420 (AI safety/quotas), 466–485 (product depth), 493–500 (DX/docs/ADR).

---

## 6. One-line bottom line

The hard part (identity, authorization, schema, build) is already done well; what remains is the unglamorous **productisation shell** — real data, real payments, real email, real tests, real monitoring, real legal pages. Close P0 items 1–8 and this becomes a credible private beta; close P1 and it becomes a credible launch.

*Report generated from source inspection on 27 November 2026. Nothing in this document was validated against a running deployment.*
