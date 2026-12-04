# Incident Runbook (plan/100 item 44)

## Detect
- **Uptime**: Better Stack monitor on `GET /api/health/db` (see `docs/UPTIME_MONITORING.md`). Alert on non-200 or latency budget breach.
- **Errors/latency**: Sentry project `chapelhill/chapel-hill`; alert rules route to Slack `#alerts` (see `docs/SENTRY_SLACK_ALERTS.md`).
- **Outbox backlog**: `/api/cron/outbox` emits a Slack HIGH/CRITICAL alert when pending backlog exceeds `OUTBOX_BACKLOG_ALERT_THRESHOLD` (default 50).
- **Logs**: Vercel/Render runtime logs; filter by `x-request-id` from response headers.

## Mitigate
1. **Acknowledge** in Slack/incident channel; assign an incident lead.
2. **Classify**: outage (5xx/health down), degradation (latency/error spike), data/integrity, or security.
3. **Stabilize**:
   - If deploy-related: rollback to previous known-good deploy (see `docs/ROLLBACK_RUNBOOK.md`).
   - If DB saturation: reduce `DATABASE_POOL_MAX`, confirm Neon pooler endpoint, pause non-critical cron traffic.
   - If notification backlog: verify Resend/Slack credentials, drain via `POST /api/cron/outbox` with `CRON_SECRET`, inspect `notification_outbox` rows.
   - If auth: verify Neon Auth/JWKS env vars and trusted domains; do not rotate secrets blindly during active incident.
4. **Communicate**: post status update (see Status Page below), ETA or next update time.

## Communicate
- Internal: `#alerts` Slack channel with severity, impact, owner, next update.
- External: update public status page component/state and post user-facing notice if customer impact > 5 min.

## Postmortem
- Within 48 hours: timeline, root cause, customer impact, detection gap, corrective actions with owners/dates.
- Add regression test or alert for the failure mode.
- Store postmortem in `docs/postmortems/YYYY-MM-DD-<slug>.md`.

## Public status page
- Endpoint/page: publish `/status` (or external status provider) showing component states: Web App, API, Database, Auth, Notifications.
- Minimum: current state, incident history, last updated timestamp, subscription for updates.
- Until an in-app `/status` page is implemented, use Better Stack status page and link it from the app footer/support docs.
