# Chapel Hill — Production Readiness Audit

Audited: 26 November 2026
Scope: repository as it exists on disk (`main`, working tree with uncommitted Neon migration work).
Method: source inspection, `package.json`/config review, `git ls-files`, route inventory, env template review. No deployment was performed.

Legend: **P0** = must fix before any public traffic. **P1** = required for an industry-standard launch. **P2** = hardening / maturity.

---

## 0. What is already production-grade

| Area | Evidence |
| --- | --- |
| Framework + type safety | Next.js 14 App Router, TypeScript, `npm run typecheck` and `npm run build` exit 0 |
| Database | Drizzle schema (`src/db/schema.ts`), generated migration (`drizzle/0000_*.sql`), pooled `postgres.js` connection, PGlite fallback for local dev |
| Server auth primitive | Neon Auth (Better Auth) ID tokens verified server-side with `jose` JWKS (`src/lib/neon-auth.ts`); `/api/users/me` and `/api/users/sync` return 401 without a token |
| Health/observability hooks | `/api/health/db`, `/api/services/status` |
| Security headers | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` in `next.config.js` |
| Env hygiene | `.env` / `.env.local` ignored; `.env.example` committed and complete |
| Error surfaces | `src/app/error.tsx`, `src/app/not-found.tsx` |

---

## 1. P0 — hard blockers

### 1.1 Rotate leaked credentials in `render.yaml`
`render.yaml` is tracked by git and previously contained live-looking values for `AUTH0_CLIENT_SECRET` and `AUTH0_SECRET`. The Auth0 block has been replaced with the public Neon Auth URLs; keep `DATABASE_URL`, `NEON_REALTIME_SECRET` and storage secrets out of the file (set them in the hosting dashboard only).
- Revoke/rotate any previously exposed Auth0/Firebase secrets in the respective dashboards now (they may exist in git history, not just the working tree).
- Delete the `envVars` block from `render.yaml`; set secrets in the hosting dashboard only.
- Scrub history (BFG / `git filter-repo`) or treat the values as permanently compromised.
- Add secret scanning (GitHub Advanced Security / `gitleaks`) to CI.

### 1.2 Remove the demo one-click login — ✅ RESOLVED 2026-11-27
`handleOneClickLogin()` (and the “Demo Accounts” block) has been deleted from `src/app/login/page.tsx`. Sign-in now requires real Neon Auth credentials, and the post-login redirect honours the middleware's `?next=` target for same-origin paths only.

_Original finding:_ the page signed in `admin@example.com` / `employer@example.com` / `jobseeker@example.com` with the literal password `password`, creating the account if missing.
- This is an authentication bypass to the admin role in any environment where seeded users exist.
- Delete it, or gate it behind `process.env.NEXT_PUBLIC_DEMO_MODE === 'true'` **and** never define that variable in production.

### 1.3 Admin area has no authorization — ✅ RESOLVED 2026-11-27
Rules are enforced in `src/middleware.ts` (session cookie required for `/admin`, `/employer`, `/dashboard`, `/hilladmin`) and again server-side in `src/app/admin/layout.tsx`, `src/app/employer/layout.tsx`, `src/app/dashboard/layout.tsx` and `src/app/hilladmin/layout.tsx` via `getServerAuth()` + the `src/lib/authz.ts` capability matrix (`platform:admin`). Verified: anonymous `GET /admin` → `307 /login?next=/admin`. Full matrix in `docs/AUTH_AND_DATA_RULES.md`.

_Original finding:_ the layout rendered the full admin shell with a static "Admin User" footer and no session or role check.
- Add `middleware.ts` that requires a session for `/admin`, `/employer`, `/dashboard`, `/hilladmin`.
- Enforce the role server-side on every admin route/handler (`isAdmin` from `src/db/users.ts`), not in the client layout.
- Add an audit log for admin mutations.

### 1.4 Production boot seeds demo data
`src/db/index.ts` → `ensureDb()` runs migrations **and** `seedIfEmpty()` (24 users, 12 companies, 18 jobs, 36 applications) on first use, in every environment, and the seed claims roles by email.
- Gate seeding behind `SEED_DEMO_DATA=true`; migrations only in production.
- Add a separate `db:seed:demo` command for staging.

### 1.5 Payments are simulated
`src/app/checkout/_components/checkout-form.tsx` states "This is a simulated payment for demo purposes", then shows a success toast. `pricing` → `/checkout` therefore converts nothing. Admin settings has a dead Stripe key field.
- Integrate a real PSP (Stripe Checkout / Paystack for Ghana), server-created sessions, webhook-driven subscription state, idempotency keys, receipts and refund policy.
- Persist plan + entitlement in Postgres and enforce limits server-side (job posts, candidate views).

### 1.6 Unauthenticated file upload / server proxies — ⚠️ PARTIALLY RESOLVED 2026-11-27
`/api/neon/storage` now requires `storage:write`, namespaces keys as `u/<userId>/...`, rejects foreign keys on read/delete with `403`, caps uploads at 10 MB and issues 1-hour private URLs. Still open: malware scanning, per-user rate limiting, and gating `/api/neon/functions/hello` + `/api/neon/realtime` to operators.

_Original finding:_ the storage route accepted `POST` uploads and `DELETE` without any identity check.
- Require `verifyNeonAuthToken` + ownership keys for uploads, cap size/MIME, scan for malware, expire signed URLs (≤15 min).
- Rate-limit and monitor these routes; never expose a generic proxy in production.

### 1.7 CSP is not a real CSP
`next.config.js` ships `script-src 'self' 'unsafe-eval' 'unsafe-inline'`. Any XSS is unmitigated.
- Move CSP to `middleware.ts` with per-request nonces, drop `unsafe-eval` in production, add `report-uri`/`report-to`, and enable Trusted Types.

### 1.8 One identity system, not two
Firebase Auth and Firestore have been fully removed from this repository. The platform now runs on a **single identity system**: Neon Auth (managed Better Auth) issuing JWTs that are verified server-side with `jose` against the Neon Auth JWKS (`src/lib/neon-auth.ts`), with user profiles persisted in Neon Postgres (`users.auth_id`).

- Browser IdP: Neon Auth via the Better Auth client in `src/lib/auth-client.ts` / `src/components/neon-auth-provider.tsx`.
- Server verification: `verifyNeonAuthToken` / `getNeonAuthIdentityFromRequest` in `src/lib/neon-auth.ts`.
- No Firebase/Firestore code, env vars, config files or docs references remain.
- With the migration complete, do not reintroduce a second IdP; implement email verification, password reset, session revocation, and MFA on top of Neon Auth.

---

## 2. P1 — required for an industry-standard launch

### 2.1 Delivery pipeline
- No `.github/workflows`, no branch protection, no required checks, no preview environments, no rollback procedure.
- Add CI: `npm ci` → `npm run lint` → `npm run typecheck` → `npm run build` → tests → `drizzle-kit` migration check → deploy.
- Add a documented rollback (previous image + backward-compatible migrations).
- Decide the real host: `render.yaml` still points at a `.onrender.com` URL; pick a host, set the real `NEXT_PUBLIC_APP_URL`/`APP_BASE_URL`, or add a `Dockerfile` (Next `standalone` output, non-root user, `HEALTHCHECK` on `/api/health/db`).

### 2.2 Tests
- Zero test files in the repo. Add: Vitest unit tests (`src/db/users.ts`, token verification, formatters), API integration tests (401/403/200 paths), Playwright smoke flows (register → login → browse jobs → apply), and an axe accessibility check.
- Target: meaningful coverage on auth, jobs, applications; not a coverage number for its own sake.

### 2.3 Observability
- Add Sentry (or OTel) for server + browser errors with release/source-maps, plus structured JSON logs with request IDs.
- Uptime checks on `/api/health/db` + `/api/services/status`, alert thresholds (latency, 5xx rate, DB connections).
- Remove `console.error`-only handling; return a stable error envelope with a correlation ID.
- `removeConsole` currently strips **all** console output in production (`next.config.js`), which would erase server logs too — scope it to client or drop it.

### 2.4 Database operations
- No RLS; all isolation is in application code. Add Postgres RLS for `users`, `jobs`, `applications` and a dedicated app role.
- Missing composite indexes for hot paths (`applications(jobId,status)`, `jobs(companyId,status)`, `support_tickets(jobId)`), plus CHECK constraints on salary/experience enums and DB-level `updated_at` triggers.
- Backups: enable Neon PITR, schedule logical dumps to object storage, and **test a restore** quarterly.
- Connection budget: `DATABASE_POOL_MAX=10` with serverless-style hosts can exhaust Neon connections — use the pooled (`-pooler`) URL and lower `max` per instance.

### 2.5 Configuration and environment
- No startup env validation. Add `src/lib/env.ts` with a Zod schema; fail fast with a readable error.
- `metadataBase` is hard-coded to `https://chapel-hill-ltd.com` while `.env` says `localhost:9002`/`.onrender.com`. Drive it from `NEXT_PUBLIC_APP_URL`.
- Node `engines` pins 20, which is past end-of-life; move to Node 22 LTS and update the host runtime.
- `next` 14.2.x is two majors behind; schedule an upgrade (React 19 / App Router changes) behind the test suite.

### 2.6 Email, notifications, integrations
- No transactional email provider: the contact form (`src/app/contacts/page.tsx`) fakes success with `setTimeout`, newsletter forms only toast, and there is no verification/reset mail.
- Add a provider (Resend/Postmark/SES), verified domain with SPF/DKIM/DMARC, a contact endpoint that persists to `support_tickets`, and unsubscribe handling.
- Job alerts / application-status notifications are copy-only; wire them to the email provider or push.

### 2.7 Trust, legal and compliance
- Footer "Terms & Conditions" and "Privacy Policy" are `href="#"`.
- No cookie consent, no data-export/delete endpoints, no retention policy, no accessibility statement, no security.txt, no subprocessor list.
- Needed for an "industry standard" launch: Terms, Privacy, cookie banner with categories, GDPR/CCPA request flow, DPA links, refund/cancellation policy.

### 2.8 Abuse prevention
- No rate limiting anywhere. Add per-IP + per-user limits on auth, contact, upload, job posting and search; return `429` with `Retry-After`.
- Add bot protection on public forms (honeypot + Turnstile), and a WAF/CDN in front of the app.
- Add request-size limits and a max upload policy at the edge.

### 2.9 SEO and discovery
- No `app/robots.ts` or `app/sitemap.ts`; metadata is global only; no `JobPosting`/`Organization` JSON-LD; OG image is the square logo.
- Add per-route metadata, canonical URLs, job structured data, dynamic OG images, and a real 1200×630 share image.

### 2.10 Analytics and product measurement
- No analytics or event tracking (no PostHog/GA4/Plausible), so the funnel (visit → register → apply → hire) is unmeasured.
- Add consent-gated analytics, core events, and a small dashboard for activation/hire rate.

---

## 3. P2 — hardening and maturity

1. **Repo hygiene:** remove `neon.ts.invalid.bak`, `hello.ts`, `.modified`, `.idx/`, `typecheck*.log`, `build*.log`, `dev*.log`, `npm-*-install.log`; they add noise and hint at secrets.
2. **Delete dead code:** `firestore.rules` and the `src/firebase/*` compatibility shims were already deleted during the Firebase removal; remaining candidates: unused `src/admin/settings`, `hero-slider.tsx` stub.
3. **Dummy data in production UI:** the homepage and `/jobs` read `DUMMY_JOBS`/`DUMMY_COMPANIES` (`src/lib/data.ts`), not `/api/jobs`. Wire the board to Postgres and make `/api/jobs` the source of truth with pagination and caching.
4. **`/api/jobs` correctness:** `ilike` on unindexed text, `count: items.length` is page length not total, no rate limit, no ETag/cache headers.
5. **Image pipeline:** remote patterns list Cloudinary + Unsplash, CSP also allows `picsum.photos`; consolidate, set `minimumCacheTTL`, use `sizes` everywhere and AVIF/WebP.
6. **Fonts:** two Google fonts via `next/font` — good; add `display: 'swap'` and preload only the weights used.
7. **Bundle budgets:** `npm run analyze` exists but no budget/CI gate. Add Lighthouse CI with LCP < 2.5 s, CLS < 0.1, INP < 200 ms.
8. **Streaming/Suspense:** several pages are fully client components (`'use client'` on `src/app/page.tsx`, `/blog`, `/jobs`) — move data fetching to server components for faster first paint and SEO.
9. **AI safety:** Genkit flows run without per-user quotas or prompt-injection review; moderation output is advisory only. Add cost caps, allow-listed models, and server-side validation before moderation decisions.
10. **Feature flags** for AI recommendations, ads, chat widget so incidents can be turned off without a deploy.
11. **PWA:** no manifest/service worker; add manifest, maskable icons, offline shell if mobile install matters.
12. **Accessibility:** run axe on the main flows; enforce keyboard focus, skip link, landmark structure, alt text and 44×44 tap targets (see `docs/UI_IMPROVEMENTS_200.md`).
13. **Design-system enforcement:** add a lint rule or visual review gate against hard-coded hex colours (the light-theme pass fixed the worst offenders).
14. **Support tooling:** `/admin/support` renders dummy tickets; connect to `support_tickets` and add SLA timers.
15. **Background jobs:** no queue/worker for email, moderation, AI re-ranking, backups; add one (pg-boss / Inngest / Neon Functions cron).
16. **Audit logging:** log admin actions, role changes, exports, deletions with actor/timestamp/IP; retain ≥ 1 year.
17. **Secrets management:** move to the host's secret store, rotate quarterly, document ownership; never in `render.yaml` or `.env.example`.
18. **Incident readiness:** runbook (detect → mitigate → communicate → postmortem), status page, on-call contact, RTO/RPO targets.
19. **Dependency security:** `npm audit`/Dependabot + lockfile review in CI; pin major versions deliberately.
20. **Release discipline:** `CHANGELOG.md`, semver tags, PR template, CODEOWNERS, conventional commits, pre-commit hooks (lint + typecheck on staged files).

---

## 4. Launch checklist (copy into the tracker)

- [ ] Purge `render.yaml` env block of hardcoded secrets, set managed env vars in the hosting dashboard only
- [ ] Remove demo login (or gate with a variable absent in prod)
- [ ] Server-side auth + role guard for `/admin`, `/employer`, `/dashboard`
- [ ] Disable automatic demo seeding in production
- [ ] Real payment provider + webhook + entitlements
- [ ] Auth on storage/realtime/function routes, upload limits
- [ ] Nonce-based CSP, no `unsafe-eval`
- [ ] Rotate Neon Auth provider secrets; purge `render.yaml` env block, set managed env vars in the hosting dashboard only
- [ ] One identity provider (Neon Auth); email verification + reset + MFA
- [ ] CI (lint/typecheck/build/test/migrate) + branch protection + rollback runbook
- [ ] Tests: unit + API + e2e smoke + axe
- [ ] Sentry/OTel + uptime alerts + structured logs
- [ ] RLS, indexes, CHECK constraints, PITR + tested restore
- [ ] Zod env validation, `metadataBase` from env, Node 22
- [ ] Transactional email + real contact endpoint
- [ ] Terms, Privacy, cookie consent, DSAR export/delete
- [ ] Rate limits + bot protection + WAF
- [ ] robots/sitemap/JSON-LD/OG image
- [ ] Analytics with consent
- [ ] Staging environment + smoke test after deploy
- [ ] Security review / pen test before public launch

*Prepared from source inspection only. Items marked as verified above were confirmed by reading the code; nothing in this document was confirmed against a live deployment.*
