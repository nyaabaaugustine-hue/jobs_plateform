# Slack Integration Plan — Chapel Hill Job Platform

## Overview
Free Slack integration for admin alerts, application lifecycle events, and system monitoring.

## Free Tier Features Used
- **Incoming Webhooks** — Send messages to Slack channels (free, no rate limits for reasonable use)
- **Block Kit** — Rich formatted messages with buttons, sections, and context
- **Slash Commands** — Admin commands (optional, requires app installation)
- **Interactivity** — Button clicks, emoji reactions (requires app installation)

## Phase 1: Incoming Webhooks (No App Required)

### 1.1 Setup
1. Go to https://api.slack.com/apps → Create New App → "From Scratch"
2. App name: "Chapel Hill Alerts"
3. Select workspace
4. Go to "Incoming Webhooks" → Activate
5. "Add New Webhook to Workspace" → Select channel (e.g., `#alerts`)
6. Copy the webhook URL

### 1.2 Environment Variables
Add to `.env.local`:
```
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/T.../B.../xxx
SLACK_CHANNEL_ALERTS=#alerts
SLACK_CHANNEL_APPLICATIONS=#applications
SLACK_CHANNEL_INQUIRIES=#inquiries
```

### 1.3 Channels to Create
| Channel | Purpose |
|---|---|
| `#alerts-critical` | Website down, DB unreachable, auth failing |
| `#alerts-high` | 5xx spikes, DB pool saturation, timeouts |
| `#alerts-medium` | Unusual error rates, traffic spikes |
| `#applications` | New applications, status changes, hires |
| `#inquiries` | Employer contact inquiries |
| `#deployments` | Build/deploy success/failure |

### 1.4 Alert Severity Mapping
| Severity | Channel | Emoji | Color |
|---|---|---|---|
| CRITICAL | `#alerts-critical` | 🔴 | red |
| HIGH | `#alerts-high` | 🟠 | orange |
| MEDIUM | `#alerts-medium` | 🟡 | yellow |
| LOW | `#alerts-low` | 🟢 | green |

## Phase 2: Implementation Files

### 2.1 Core Slack Service
- `src/lib/slack.ts` — Main notification service
- `src/lib/slack-blocks.ts` — Block Kit message builders
- `src/lib/slack-config.ts` — Configuration and channel routing

### 2.2 Alert Integration Points
- `src/app/api/health/db/route.ts` — DB health check failures
- `src/app/api/applications/route.ts` — New application notifications
- `src/app/api/job-inquiries/route.ts` — New inquiry notifications
- `src/app/api/users/sync/route.ts` — New user registration (optional)

### 2.3 Admin Dashboard
- `src/app/admin/settings` — Slack config UI (webhook URL, channel selection, test button)
- `src/app/admin/system-health` — Slack alert history (optional)

## Phase 3: Alert Deduplication & Rate Limiting
- Cooldown: 5 minutes between identical alerts
- Max 10 alerts per minute per channel
- Recovery notifications when issues resolve

## Phase 4: Interactive Features (Optional, Requires App Installation)
- Slash commands: `/chapel-hill status`
- Interactive buttons: Acknowledge/Resolve on alert messages
- Emoji reactions: ✅ acknowledge, 🟢 resolved

## Implementation Priority
1. **P0**: Incoming webhook service + basic alerts
2. **P1**: Application/inquiry notifications
3. **P2**: Admin dashboard config UI
4. **P3**: Interactive features (slash commands, buttons)