# Email Notifications — Resend Integration

## What Was Implemented

### 1. Email Service (`src/lib/email.ts`)
- Resend SDK integration
- `sendEmail()` — generic email sender
- `sendApplicationReceivedEmail()` — candidate confirmation
- `sendApplicationStatusEmail()` — status change notification
- `sendNewApplicationEmailToEmployer()` — employer notification
- `sendInquiryConfirmationEmail()` — inquiry confirmation
- HTML templates with responsive design
- Graceful fallback when RESEND_API_KEY not set

### 2. API Route Integration
- `POST /api/applications` → sends confirmation email to candidate + notification to employer
- `PATCH /api/applications/[id]` → sends status change email to candidate
- `POST /api/job-inquiries` → sends inquiry confirmation email to candidate

### 3. Environment Variables
- `RESEND_API_KEY` — Resend API key (free tier: 3,000 emails/month)
- `EMAIL_FROM` — Sender address (default: Chapel Hill <notifications@chapelhill.com.gh>)

### 4. All Emails Are Fire-and-Forget
- Never block API responses
- Graceful fallback when not configured
- Console logging for debugging

## Email Templates

### Application Received (to Candidate)
- Subject: "Application Received: {jobTitle} at {companyName}"
- Content: Confirmation, next steps, link to dashboard

### Application Status Change (to Candidate)
- Subject: "Application Update: {jobTitle} at {companyName} — {status}"
- Content: Status badge, message, employer note, link to details
- Statuses: SCREENING, SHORTLISTED, INTERVIEW, OFFER, HIRED, REJECTED

### New Application (to Employer)
- Subject: "New Application: {applicantName} for {jobTitle}"
- Content: Applicant details, CV name, link to review

### Inquiry Confirmation (to Candidate)
- Subject: "Inquiry Sent: {jobTitle} at {companyName}"
- Content: Confirmation, employer will respond, link to browse jobs

## Setup Steps

1. Create account at https://resend.com
2. Create API key
3. Add to `.env.local`: `RESEND_API_KEY=re_xxx`
4. Optionally set `EMAIL_FROM` (default provided)
5. Restart dev server
6. Emails will be sent automatically on events

## Free Tier Limits
- 3,000 emails/month
- 100 emails/day
- No credit card required for free tier