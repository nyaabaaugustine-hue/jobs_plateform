# Sentry → Slack Alerts (plan/100 item 38)

## App-side prerequisites
- `SLACK_WEBHOOK_URL` is configured in deployment env (see `.env.example`). This enables in-app Slack alerts (including outbox backlog alerts).
- Sentry SDK is configured end-to-end (`@sentry/nextjs`, `next.config.js` with `withSentryConfig`, SENTRY_* env vars).

## Sentry project alert wiring (operator)
1. In Sentry, go to **Settings > Integrations > Slack** and install/connect the workspace.
2. Select the `chapelhill/chapel-hill` project.
3. Create alert rules:
   - **High error rate**: when error events exceed threshold over 5 min → notify `#alerts`.
   - **New issue regression**: when a resolved issue regresses → notify `#alerts`.
   - **p95 latency degradation**: transaction p95 > 2500ms for key routes over 15 min → notify `#alerts`.
4. Set action to Slack channel `#alerts` and include environment/release tags.
5. Verify by sending a test alert from Sentry.

## Evidence
- Slack webhook env: `.env.example:126`
- Slack client: `src/lib/slack.ts`
- Sentry config: `next.config.js:112-118`, `src/instrumentation.ts`
