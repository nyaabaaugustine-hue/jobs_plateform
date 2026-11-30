# Slack Integration — Vercel Environment Variables

## ✅ YES — Only the Webhook URL is Required!

The channel variables have **built-in defaults** in the code:

```typescript
// From src/lib/slack.ts
const SLACK_CHANNEL_ALERTS = process.env.SLACK_CHANNEL_ALERTS?.trim() || '#alerts';
// Defaults to #alerts, #applications, #inquiries, #deployments
```

So you only need to add **one variable** to Vercel:

| Variable | Value | Required? |
|---|---|---|
| `SLACK_WEBHOOK_URL` | `https://hooks.slack.com/services/T.../B.../xxx` | **YES** |
| `SLACK_CHANNEL_ALERTS` | `#alerts` | No (default) |
| `SLACK_CHANNEL_APPLICATIONS` | `#applications` | No (default) |
| `SLACK_CHANNEL_INQUIRIES` | `#inquiries` | No (default) |
| `SLACK_CHANNEL_DEPLOYMENTS` | `#deployments` | No (default) |

## 📋 Setup Steps

### Step 1: Create 4 Channels in Slack

Go to: https://app.slack.com/client/T0CL12VMP09/D0CKU1EQPV3

Click **"+"** next to "Channels" → "Create a channel" → Create these 4:

| # | Channel Name | Purpose |
|---|---|---|
| 1 | `alerts` | System alerts, errors, DB health |
| 2 | `applications` | New applications, status changes |
| 3 | `inquiries` | Employer contact inquiries |
| 4 | `deployments` | Build/deploy notifications |

### Step 2: Get Webhook URL

1. Go to: https://app.slack.com/app-settings/T0CL12VMP09/A0CN00VGZBK/incoming-webhooks
2. Toggle "Activate Incoming Webhooks" → **ON**
3. Click "Add New Webhook to Workspace"
4. Select channel: `#alerts`
5. **Copy the webhook URL**

### Step 3: Add to Vercel

1. Vercel Dashboard → Your Project → Settings → Environment Variables
2. Add: `SLACK_WEBHOOK_URL` = `https://hooks.slack.com/services/...`
3. Select: Production, Preview, Development
4. Click "Save" → Redeploy

### Step 4: Test

1. Go to Admin Settings → Integrations tab
2. Click "Send test alert"
3. Check Slack `#alerts` channel

## 🔗 Quick Links

| Resource | URL |
|---|---|
| Slack App Settings | https://app.slack.com/app-settings/T0CL12VMP09/A0CN00VGZBK/general |
| Incoming Webhooks | https://app.slack.com/app-settings/T0CL12VMP09/A0CN00VGZBK/incoming-webhooks |
| Create Channels | https://app.slack.com/client/T0CL12VMP09/D0CKU1EQPV3 |
| Vercel Env Vars | (Your Vercel Dashboard → Settings → Environment Variables) |

## ✅ Summary

**Only `SLACK_WEBHOOK_URL` is required.** The 4 channel variables have defaults built into the code. Create the 4 Slack channels, get the webhook URL, add it to Vercel, and you're done.