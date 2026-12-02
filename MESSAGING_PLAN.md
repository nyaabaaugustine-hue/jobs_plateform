# Messaging Feature Implementation Plan

## Overview
Add messaging functionality allowing admins/managers to send messages to job seekers, with email notifications via Resend.

## Components Affected

### 1. API Routes (already exist, need enhancements)
- `src/app/api/messages/route.ts` - Handles GET (list conversations) and POST (send message)
- No changes needed to API schema - already supports recipientId, body, applicationId

### 2. Admin Dashboard (`/admin`)
- **File**: `src/app/admin/admin-shell.tsx`
- **Change**: Add `<SidebarMenuItem>` with `/admin/messages` link in `menuItems` array
- **New Page**: `src/app/admin/messages/page.tsx` - Admin can send messages to job seekers

### 3. Employer Dashboard (`/employer`)
- **File**: `src/app/employer/employer-shell.tsx`
- **Change**: Ensure `/employer/messages` is in the navigation sidebar (already has page)
- **New**: Enhance to allow sending messages to job seekers/applicants

### 4. Job Seeker Dashboard (`/dashboard`)
- **File**: `src/app/dashboard/dashboard-shell.tsx`
- **Change**: Add `<SidebarMenuItem>` with `/messages` or integrate into existing profile/messages
- **New Page**: `src/app/dashboard/messages/page.tsx` - Job seekers view messages from employers/admins

### 5. Messaging Page Components (new)
- `src/app/admin/messages/page.tsx` - Admin sending messages to job seekers
- `src/app/dashboard/messages/page.tsx` - Job seeker inbox view
- Shared component: `src/components/shared/message-item.tsx`

### 6. Email Notifications (Resend)
- When a message is sent via `/api/messages POST`, also send Resend email
- Trigger: after successful DB insert in `src/app/api/messages/route.ts`
- Email content: message preview, sender info, call-to-action

## Data Flow

```
Admin/Employer → /api/messages POST → DB (messages table) → Resend email → Job seeker email inbox
                                          ↓
                                  Job seeker views in dashboard
```

## Role-Based Access

| From Role | Can Message | Recipients |
|---|---|---|
| Admin | Job seekers | All registered job seekers |
| Employer | Applicants/job seekers | Users who applied to their jobs |
| Job Seeker | Employers/Admins | Recipients from conversation |

## Implementation Phases

### Phase 1: API ✅ (Complete)
- `/api/messages` GET/POST already implemented
- Schema supports recipientId, body, applicationId

### Phase 2: Admin Messages Page
- Create `src/app/admin/messages/page.tsx`
- Integrate into admin-shell.tsx navigation
- Role-based: admins can message any job seeker

### Phase 3: Employer Messages Page
- Enhance existing `src/app/employer/messages/page.tsx`
- Filter to show only applicants for employer's jobs
- Add "Send Message" button per applicant

### Phase 4: Job Seeker Messages Page
- Create `src/app/dashboard/messages/page.tsx`
- Show conversations with employers/admins
- Display email notifications

### Phase 5: Resend Email Notifications
- Modify `/api/messages` POST to trigger Resend
- Send email to recipient when new message received
- Email template with message preview

### Phase 6: Navigation Menu Items
- Add to all three dashboards' sidebars
- Proper routing and access control

## UI/UX Spec

### Admin Messages Page
- Header: "Messages to Job Seekers"
- Search/filter bar
- Conversations list with last message preview
- "New Message" button modal/form
- Select job seeker by name/email
- Text input (max 5000 chars)
- Send button with success toast

### Job Seeker Messages Page  
- Header: "Your Messages"
- Conversations grouped by employer/admin
- Each conversation shows: name, avatar, last message, timestamp
- Click to expand and view full thread
- Email notification indicator

### Resend Email
- Sender: onboarding@resend.dev (or configured EMAIL_FROM)
- Subject: "You have a new message from [Sender Name]"
- Preview: first 100 chars of message
- CTA: "View message on Chapel Hill Jobs"
- Footer: Unsubscribe link, platform link

---

## Files to Create/Modify

### Create:
- `src/app/admin/messages/page.tsx`
- `src/app/dashboard/messages/page.tsx`
- `src/components/shared/message-item.tsx` (optional shared component)

### Modify:
- `src/app/admin/admin-shell.tsx` - Add messages menu item
- `src/app/employer/employer-shell.tsx` - Ensure messages in navigation
- `src/app/dashboard/dashboard-shell.tsx` - Add messages navigation
- `src/app/api/messages/route.ts` - Add Resend email trigger

---

## Timeline

1. **Day 1**: API enhancements + Resend integration
2. **Day 2**: Admin messages page + navigation
3. **Day 3**: Employer messages enhancements
4. **Day 4**: Job seeker messages page + navigation
5. **Day 5**: Testing, QA, deploy

---

**Priority**: High - This enables core communication functionality between platform users.
