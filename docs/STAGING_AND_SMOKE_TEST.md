# Staging Environment & Smoke Test (plan/100 item 50)

## Staging environment
- **Host**: Vercel preview/staging project (or dedicated Render service) using the same build command as production.
- **Database**: separate Neon branch/database (never production). Create with Neon branching, e.g. `staging` branch off `main`/production parent; set `DATABASE_URL` to the staging branch pooled connection string.
- **Secrets**: staging-only values for Neon Auth, storage, Resend, Slack webhook (test channel), Sentry DSN/environment=`staging`, `CRON_SECRET`.
- **Config parity**: same env var names as `.env.example`; `NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`.

## Post-deploy smoke test
Run after every staging/production deploy:

1. `GET /api/health/db` returns 200.
2. Home page loads (`/`) and renders without console errors.
3. Jobs listing loads (`/jobs`) and search/filter responds.
4. Auth: sign-in page renders; test user can log in (staging only).
5. Authenticated flow: open dashboard, view saved jobs/applications.
6. Admin (staging admin user): `/admin` loads, observability cards render, overview metrics load.
7. API sanity: `GET /api/jobs?limit=1` returns 200 with expected shape.
8. Cron: `POST /api/cron/outbox` with valid `CRON_SECRET` returns 200 JSON.
9. Sentry: confirm release/environment event appears for deploy.
10. Slack: trigger test alert path (admin slack-test or outbox test) in staging channel.

Record smoke test result in deploy PR/release notes with timestamp, deploy SHA, and operator.
