# Production deploy readiness checklist

## Current completed state

- Neon project linked: `summer-scene-32951316`, branch `production`.
- Neon services declared and deployed: Postgres, Auth, Object Storage, Functions, Realtime.
- Drizzle migration applied to real Neon Postgres and demo data seeded.
- Neon service endpoints implemented and smoke-tested.
- `npm run typecheck` and `npm run build` pass.
- Realtime direct subscription proof passed.

## Remaining before production deploy

### 1. Environment and secrets

- [ ] Move all secrets out of the repository.
- [ ] Replace hardcoded values in `render.yaml` with managed environment variables or Render secret references (keep `DATABASE_URL` / `NEON_REALTIME_SECRET` / storage secrets out of the file).
- [ ] Set production `NEXT_PUBLIC_APP_URL` and `APP_BASE_URL` to the deployed origin (for example `https://jobs-plateform.vercel.app`).
- [ ] Set `NEXT_PUBLIC_NEON_AUTH_URL` in Vercel; it is inlined at build time and the browser SDK has no localhost fallback in production.
- [ ] Add the deployed origin to Neon Auth trusted domains: `neon neon-auth domain add https://jobs-plateform.vercel.app`.
- [ ] Set Google/Gemini variables.
- [ ] Set Neon variables:
  - `DATABASE_URL`
  - `DATABASE_URL_UNPOOLED`
  - `NEON_BRANCH`
  - `NEON_BRANCH_ID`
  - `NEON_AUTH_BASE_URL`
  - `NEON_AUTH_JWKS_URL`
  - `NEON_AUTH_COOKIE_SECRET`
  - `NEON_BUCKET_NAME`
  - `NEON_FUNCTION_HOST_SUFFIX`
  - `NEON_FUNCTIONS_URL`
  - `NEON_REALTIME_URL`
  - `NEON_REALTIME_SECRET`
  - `NEON_ORG_ID`
  - `NEON_PROJECT_ID`
  - `NEON_API_KEY`
- [ ] Set AWS object-storage variables.
- [ ] Set `DATABASE_URL` (Neon pooled URL) for runtime and `DATABASE_URL_UNPOOLED` for migrations.
- [ ] Set `DRIZZLE_MIGRATIONS_DIR`.

### 2. Database

- [ ] Run migrations as a release step.
- [ ] Seed only when intentionally required; production should not automatically seed demo data.
- [ ] Add production-safe backup and restore process.
- [ ] Add point-in-time recovery if available.
- [ ] Add connection pooling strategy.

### 3. Auth and security

- [ ] Complete real Neon Auth token verification proof.
- [ ] Add rate limiting.
- [ ] Add input validation.
- [ ] Add security headers.
- [ ] Add role/permission enforcement.
- [ ] Add audit logging.

### 4. Neon services

- [ ] Postgres connected via `DATABASE_URL`.
- [ ] Neon Auth configured and verified.
- [ ] Object Storage bucket configured.
- [ ] Functions deployed.
- [ ] Realtime enabled and subscribed.

### 5. Hosting

- [ ] Update `render.yaml` to remove hardcoded secrets.
- [ ] Set runtime Node 26 for Vercel (`engines.node = "26.x"`); confirm Render's supported version separately.
- [ ] Set build command: `npm run build`.
- [ ] Set start command: `npm start`.
- [ ] Add health check path.
- [ ] Configure production domain and SSL.
- [ ] Configure auto-deploy or manual deploy policy.

### 6. Observability

- [ ] Error tracking.
- [ ] Analytics.
- [ ] Uptime monitoring.
- [ ] Structured logs.
- [ ] Database and service alerts.

### 7. Testing and CI

- [ ] Add lint, typecheck, unit, integration and E2E tests.
- [ ] Add CI pipeline.
- [ ] Add preview deployments.
- [ ] Add staging environment.

### 8. Performance and scalability

- [ ] Add CDN/static caching.
- [ ] Add ISR/static generation strategy.
- [ ] Add image optimization.
- [ ] Add database indexing.
- [ ] Add caching layer.
- [ ] Add connection pooling.

### 9. Compliance and operations

- [ ] Add accessibility audit.
- [ ] Add legal/privacy/cookie pages.
- [ ] Add backups and disaster recovery.
- [ ] Add incident response runbook.

## Suggested immediate production hardening order

1. Replace hardcoded secrets in `render.yaml`.
2. Configure production environment variables.
3. Run migrations against production Neon branch.
4. Deploy app and function.
5. Verify production endpoints.
6. Add monitoring and alerts.
7. Add CI/preview deploys.
8. Add security/rate-limit hardening.
9. Add observability.
10. Add accessibility and performance work.

## Production deploy command sequence

```bash
npm run build
npm start
```

For Neon:

```bash
neon deploy --env .env -y
```

For database:

```bash
npm run db:migrate
```
