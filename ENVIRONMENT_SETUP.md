# Environment setup

Status: **DRAFT** — Phase 2 of the production-readiness directive. No secret values appear in this document. Fill values directly in each hosting provider's dashboard.

Last updated: 2026-11-27

---

## 1. Environments

| Environment | Purpose | Database | Auth origin | Status |
|---|---|---|---|---|
| Local | Development, manual verification | Local `.env` pointing at a Neon dev branch or local Postgres | `http://localhost:9002` | Working |
| Staging | Integration tests, load tests, alert tests | **Separate Neon branch or database required** | `https://<staging-host>` | NOT CREATED |
| Production | Real users | Neon `production` branch | `https://jobs-plateform.vercel.app` | Env vars incomplete |

Rules:

- Never point staging at the production Neon branch.
- Never copy production secrets into staging or local.
- Alert messages must identify the environment.
- Destructive load tests and schema changes are staging-only unless explicitly authorized for production.

---

## 2. Required environment variables

### 2.1 Hard-required by code

| Variable | Where to get it | Where to set it | Safe in browser? |
|---|---|---|---|
| `DATABASE_URL` | Neon Console → Connection Details → **Pooled** connection string | Vercel / Render secret store | No |
| `DATABASE_URL_UNPOOLED` | Neon Console → Direct connection string | Migration/admin jobs only | No |
| `NEON_AUTH_BASE_URL` | Neon Console → Auth → branch Auth URL | Vercel / Render | No |
| `NEON_AUTH_JWKS_URL` | Same Auth page → JWKS URL | Vercel / Render | No |
| `NEXT_PUBLIC_NEON_AUTH_URL` | Same Auth URL, browser-facing | Vercel env (must exist **before build**) | Yes — public endpoint only |
| `AWS_ACCESS_KEY_ID` | Neon Object Storage credentials | Vercel / Render secret store | No |
| `AWS_SECRET_ACCESS_KEY` | Neon Object Storage credentials | Vercel / Render secret store | No |
| `AWS_ENDPOINT_URL_S3` | Neon Object Storage S3 endpoint | Vercel / Render | No |
| `AWS_REGION` | Neon region, e.g. `us-east-2` | Vercel / Render | No |
| `NEON_REALTIME_URL` | Neon Realtime WebSocket URL | Vercel / Render | No |
| `NEON_REALTIME_SECRET` | Neon Realtime secret | Vercel / Render secret store | No |

### 2.2 App URLs

| Variable | Production value |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `https://jobs-plateform.vercel.app` |
| `APP_BASE_URL` | `https://jobs-plateform.vercel.app` |

`metadataBase` in `src/app/layout.tsx` is currently hard-coded and must be derived from `NEXT_PUBLIC_APP_URL` before relying on social/OG metadata.

### 2.3 Operational / optional

| Variable | Purpose |
|---|---|
| `NEON_ORG_ID` | Neon CLI metadata |
| `NEON_PROJECT_ID` | Neon CLI metadata |
| `NEON_BRANCH` | Neon CLI metadata |
| `NEON_BRANCH_ID` | Neon Function URL construction |
| `NEON_FUNCTION_HOST_SUFFIX` | Neon Function URL construction |
| `NEON_BUCKET_NAME` | Defaults to `uploads` |
| `NEON_API_KEY` | CLI only; never used by browser/server runtime |
| `DATABASE_POOL_MAX` | Per-instance pool cap; keep low on serverless |
| `DRIZZLE_MIGRATIONS_DIR` | Defaults to `./drizzle` |
| `GOOGLE_API_KEY` / `GEMINI_API_KEY` / `GOOGLE_GENAI_API_KEY` | AI features; degrade gracefully when absent |
| `SMOKE_AUTH_EMAIL` / `SMOKE_AUTH_PASSWORD` | Optional local proof script only; never production |

`NEON_AUTH_COOKIE_SECRET` and `NEON_FUNCTIONS_URL` are documented but not currently read by application code. Do not add them expecting behaviour to change until wired.

---

## 3. Vercel configuration

1. Open the project at https://vercel.com/dashboard.
2. Go to **Settings → Environment Variables**.
3. Add the variables from §2.1 and §2.2 to the appropriate environments.
4. Set `NEXT_PUBLIC_*` values **before** triggering a deployment — they are inlined at build time.
5. Redeploy `main` after any `NEXT_PUBLIC_*` change.
6. Verify:

```bash
curl https://jobs-plateform.vercel.app/api/health/db
curl https://jobs-plateform.vercel.app/api/jobs?limit=2
```

Expected: `200` with a Postgres driver and job rows.

Current blocker: the deployed bundle was inspected and `NEXT_PUBLIC_NEON_AUTH_URL` was missing; `/api/health/db` returned `503` because `DATABASE_URL` was missing.

---

## 4. Neon Auth trusted domains

Run once per origin, including the protocol and no trailing slash:

```bash
neon neon-auth domain add https://jobs-plateform.vercel.app
neon neon-auth domain add https://<staging-host>
neon neon-auth domain list
```

Already completed for production: `https://jobs-plateform.vercel.app`.

Localhost is trusted by default while the Neon "Allow Localhost" setting is enabled. Disable that setting for production hardening only after staging/local development no longer needs it.

---

## 5. Service accounts and signup links

Use free tiers first. Obtain credentials, then set them directly in the hosting dashboard. Do not paste secret values into chat, issues or source files.

| Service | Link | Credentials needed |
|---|---|---|
| Neon | https://console.neon.tech/ | Pooled and direct Postgres URLs, Auth URL/JWKS, Realtime URL/secret, storage keys |
| Vercel | https://vercel.com/dashboard | Environment variables |
| Upstash Redis | https://console.upstash.com/ | REST URL + token |
| Typesense Cloud | https://cloud.typesense.org/ | Host, port, search-only key, admin key |
| Inngest | https://app.inngest.com/sign-up | Event key + signing key |
| Sentry | https://sentry.io/signup/ | DSN, optional auth token for source maps |
| Better Stack | https://betterstack.com/ | Uptime endpoint URLs and alert channels |
| Grafana k6 | https://grafana.com/docs/k6/latest/ | No account required for local open-source use |
| OpenTelemetry | https://opentelemetry.io/docs/ | Backend endpoint when selected |

Key safety:

- Browser-safe: Typesense **search-only** key, Sentry DSN, public Neon Auth URL.
- Server-only: Neon `DATABASE_URL`, admin keys, Redis token, Inngest signing key, Realtime secret, AWS secret.
- Never commit `.env`, `.env.local`, tokens, passwords or DSNs with credentials.

---

## 6. Staging creation checklist

- [ ] Create a separate Neon branch/database for staging.
- [ ] Create a separate Neon Auth configuration for staging.
- [ ] Add the staging origin to Neon Auth trusted domains.
- [ ] Create a Vercel staging environment or separate project.
- [ ] Use distinct Sentry/Inngest/Redis/Typesense projects with environment tags.
- [ ] Verify alerts say `STAGING` and production alerts say `PRODUCTION`.
- [ ] Run migrations and seed only intentionally in staging.
- [ ] Confirm production credentials are absent from staging.

---

## 7. Verification commands

```bash
npm --prefix jobs_plateform run typecheck
npm --prefix jobs_plateform run build
curl https://<host>/api/health/db
curl https://<host>/api/jobs?limit=2
neon neon-auth domain list
```

After monitoring integrations are added:

```bash
# Sentry test event, Inngest dev server, k6 smoke profile — commands documented in their setup guides
```

No external integration will be marked complete until a real test event or response is observed.