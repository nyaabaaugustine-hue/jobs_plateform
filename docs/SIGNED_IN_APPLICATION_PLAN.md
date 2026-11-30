# Signed-in application and employer-contact plan

> Execution tracking now lives in [`MASTER_IMPLEMENTATION_PLAN.md`](./MASTER_IMPLEMENTATION_PLAN.md). This document remains the security/data-model reference.

## Goal

Give a signed-in candidate a complete, durable application flow: manage a real bio and multiple CVs, apply with a selected CV and optional cover letter, and contact the employer from the job page. Every contact action creates a record that admin and the specific company can read.

## Core rules

1. **Identity is server-derived.** The candidate id, company id, and storage ownership come from the verified Neon Auth JWT and the `users` row. The client never supplies them.
2. **Candidate-only actions.** Applying and logging employer inquiries require `role === 'jobSeeker'`. Employers, recruiters, hiring managers, and admins are redirected away from candidate actions. Anonymous users go to `/login?next=...`.
3. **No public CVs.** CVs live in per-user Neon Object Storage. Employers/admins receive short-lived presigned URLs only through an application they are authorized to manage.
4. **Applications are immutable snapshots.** Submitting stores the selected CV key/name and a profile snapshot (bio, headline, skills, experience, education). Later profile edits never rewrite a past application.
5. **Live jobs only.** Demo listings and expired/inactive jobs cannot be applied to or generate inquiries.
6. **Company scoping.** A company sees only its own applications/inquiries via `companies.employerId = user.id OR users.companyId = user.companyId`. Admin sees all.

## Data model

### `candidate_resumes`
- `id`, `userId -> users.id`
- `name`, `storageKey`, `contentType`, `size`
- `isDefault`
- `createdAt`, `updatedAt`
- One default per user enforced in the API transaction.

### `applications` additions
- `resumeKey`, `resumeName`
- `profileSnapshot` JSONB with the exact candidate data used at submission

These supplement the existing unique `(jobId, applicantId)` constraint and status/pipeline fields.

### `job_inquiries`
- `id`, `candidateId -> users.id`, `jobId -> jobs.id`, `companyId -> companies.id`
- `channel` (`email` | `whatsapp`)
- `readAt`, `createdAt`
- Indexes for candidate, company, and job feeds.

## APIs

| Endpoint | Purpose | Authorization |
| --- | --- | --- |
| `GET/POST/PATCH/DELETE /api/candidate/resumes` | Manage the caller's CV library | `storage:write`, key ownership enforced |
| `POST /api/applications` | Apply with selected CV + cover letter | `applications:apply`, candidate role |
| `GET /api/applications/[id]/resume` | Presign an applicant's CV | `canManageApplication()` |
| `POST /api/job-inquiries` | Save inquiry, return deep link | candidate role, live job |
| `GET /api/job-inquiries?scope=company` | Admin/company inquiry feed | `applications:read:company` or admin |
| `PATCH /api/job-inquiries/[id]` | Mark inquiry read | same as feed |
| `GET /api/jobs/[id]` | Include admin-managed company contact fields | public, non-secret business contacts |

## UI

### Candidate
- `/dashboard/profile`: bio/headline/skills/experience/education plus CV library (upload, set default, download, delete, replace).
- `/jobs/[id]`: signed-in candidates see the apply dialog with profile summary, CV selector, cover letter; after submit, status and CV used.
- `/jobs/[id]`: signed-in candidates also see **Email us**, **Send WhatsApp message**, and **See openings** in the Apply Now card.

### Company
- `/employer/inquiries`: inquiries for the company's jobs, with candidate/job/channel/time and unread state.
- Existing application review screens gain the submitted CV and profile snapshot.

### Admin
- `/admin/inquiries`: all inquiries, filterable by company; unread state.
- Admin overview gets an inquiry count.

## Sequencing

1. Schema, migration, relations, and shared types.
2. CV library API + profile page CV manager.
3. Apply API snapshot support + job detail apply flow.
4. Job contact fields + inquiry API + job detail contact actions.
5. Admin and company inquiry dashboards + navigation.
6. Typecheck, isolated production build, smoke tests, browser verification, commit.
