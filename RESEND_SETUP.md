# Resend Email Setup — Complete

## ✅ Resend Account Setup

- **Authenticated:** CLI login successful (full_access scope)
- **API Key Created:** `re_***` (Chapel Hill App, sending_access — key stored in .env.local)
- **Test Email Sent:** ✅ Delivered to `delivered@resend.dev` (email ID: `01a22bae-67da-789c-8d8a-0a122698655e`)
- **Sender:** Chapel Hill Managers Ltd `<onboarding@resend.dev>` (Resend test domain)
- **Domain:** Using Resend's test domain (no custom domain needed for testing)

## 📋 Environment Variables

### `.env.local` (already set)
```
RESEND_API_KEY=re_*** (your key here)
EMAIL_FROM=Chapel Hill Managers Ltd <onboarding@resend.dev>
```

### Vercel (add these)
| Variable | Value | Required? |
|---|---|---|
| `RESEND_API_KEY` | `re_***` (your key here) | Yes |
| `EMAIL_FROM` | `Chapel Hill Managers Ltd <onboarding@resend.dev>` | No (default) |

## 📧 Email Templates Implemented

| Template | Trigger | Recipient | Subject |
|---|---|---|---|
| Application Received | `POST /api/applications` | Candidate | "Application Received: {job} at {company}" |
| New Application Alert | `POST /api/applications` | Employer | "New Application: {name} for {job}" |
| Application Status Change | `PATCH /api/applications/[id]` | Candidate | "Application Update: {job} — {status}" |
| Inquiry Confirmation | `POST /api/job-inquiries` | Candidate | "Inquiry Sent: {job} at {company}" |

## 📊 Free Tier Limits
- 3,000 emails/month
- 100 emails/day
- No credit card required

## 🧪 Testing
1. Start dev server: `npm run dev`
2. Sign in as a job seeker
3. Apply for a job → email sent to candidate + employer
4. Employer changes status → email sent to candidate
5. Send inquiry → confirmation email sent to candidate

## 🔗 Quick Links
- Resend Dashboard: https://resend.com/emails
- API Keys: https://resend.com/api-keys
- Domains: https://resend.com/domains
- Docs: https://resend.com/docs