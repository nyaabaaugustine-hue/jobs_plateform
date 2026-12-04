# Uptime Monitoring (plan/100 item 39)

## Target
- **Endpoint**: `GET /api/health/db`
- **Expected**: HTTP 200 with JSON body indicating DB connectivity; non-200 is an incident signal.
- **Cadence**: 1 minute checks from at least two regions.

## Better Stack (free tier) setup
1. Create a Better Stack Uptime monitor.
2. URL: `https://<production-domain>/api/health/db`
3. Method: GET; expected status: 200.
4. Alerting: notify Slack `#alerts` and on-call email/SMS.
5. Confirmation: require 2 failed checks before alerting; recovery notification on.
6. Optional: add heartbeat/cron monitor for `/api/cron/outbox` execution.

## Notes
- The health endpoint exercises DB connectivity; keep it lightweight and do not expose secrets.
- Pair with Sentry alerts and outbox backlog alerts for full coverage.
- Evidence: health endpoint at `src/app/api/health/db/route.ts`; cron endpoint at `src/app/api/cron/outbox/route.ts`.
