# Rollback Runbook (plan/100 item 52)

## When to rollback
- Sustained 5xx, health check failures, auth outage, data corruption risk, or critical regression after deploy.

## Application rollback
1. **Identify last known good deploy**: Vercel deployment ID/commit SHA or Render deploy.
2. **Rollback app**:
   - Vercel: promote previous deployment to production (instant rollback).
   - Render: redeploy previous commit/image.
3. **Verify**: `GET /api/health/db` returns 200; smoke test key flows (see `docs/STAGING_AND_SMOKE_TEST.md`).
4. **Communicate**: update incident channel/status page.

## Database / migration rollback
- **Prefer forward-fix**. Drizzle migrations are forward-only in normal operation.
- Before applying migrations, ensure they are **backward-compatible** with the previous app version (add columns nullable/defaulted, avoid destructive renames/drops in same deploy).
- If a migration caused issues:
  1. Roll back app to previous version compatible with old schema.
  2. Assess data impact; write a corrective forward migration if needed.
  3. Do **not** manually drop data in production without backup and approval.
- Neon: use point-in-time restore/branch from before incident for recovery investigation; do not swap production blindly.

## Post-rollback
- Open incident/postmortem, capture failing commit, add regression test, fix forward before redeploying.
