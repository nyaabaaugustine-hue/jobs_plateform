# Chapel Hill — master implementation plan

Status: active
Last updated: 2026-11-29
Scope: dashboard navigation polish, signed-in candidate applications, employer contact inquiries, cross-theme/UI hardening, and release verification.

This plan supersedes the sequencing section of `docs/SIGNED_IN_APPLICATION_PLAN.md`; that document remains the security/data-model reference.

---

## 1. Definition of done

The work is complete when all of the following are true:

1. A signed-in job seeker can manage a bio and multiple CVs, then apply to a live job with a selected CV and an optional cover letter.
2. Every submitted application stores an immutable profile + CV snapshot; later profile edits do not change it.
3. Duplicate applications are blocked by both UI state and the database unique constraint.
4. From a job page, a signed-in job seeker can choose **Email us**, **Send WhatsApp message**, or **See openings**; email/WhatsApp actions persist an inquiry before opening the deep link.
5. Admin can read every inquiry; an employer can read only inquiries for its own company. Cross-tenant reads return `403`/empty, never another company's rows.
6. Admin and the owning company can open the exact CV and profile snapshot attached to an application, and nobody else can.
7. Dashboard navigation (admin, employer, candidate) has consistent premium hover/active/focus states and usable collapsed-sidebar tooltips.
8. Company identity blocks (name, verified badge, industry, location, website) are readable in light, dark, and midnight themes.
9. No floating surface (dock, WhatsApp, AI chat, ad panel, toasts, sticky apply bar, mobile nav) covers another or blocks primary content at 320–1440 px.
10. `npm run typecheck`, lint, production build, smoke tests, and the targeted browser matrix pass.
11. Only intended files are committed; `.eslintrc.json` stays untracked/excluded.

---

## 2. Current state

### Done in the working tree (uncommitted)

| Area | State |
| --- | --- |
| Schema + migration | `candidate_resumes`, `job_inquiries`, `inquiry_channel`, application `resumeKey`/`resumeName`/`profileSnapshot`; migration `drizzle/0005_wide_shinobi_shaw.sql` applied. |
| CV library API | `src/app/api/candidate/resumes/route.ts` — GET/POST/PATCH/DELETE with ownership, default handling, delete protection when referenced by an application. |
| Company profile contact | `src/app/companies/[id]/page.tsx` premium Email/WhatsApp buttons; admin-managed contact fields already exist. |
| Company identity contrast | Theme-safe foregrounds in `src/app/companies/[id]/page.tsx` and `src/components/company-card.tsx`. |
| Dashboard nav | Shared `src/components/ui/sidebar.tsx` hover/active motion + collapsed tooltips wired in all three shells; `src/components/shared/mobile-bottom-nav.tsx` active/hover polish. |
| Floating system | `AdPanel` hidden below `xl`; dock `flex-col-reverse` + max-height; toasts top-right; WhatsApp/AI panels viewport-constrained. |
| Hero/search/regions | 4s slider, Uiverse search widget, 16 Ghana regions, updated Cloudinary region images, logo aspect fix. |
| Runtime polish | Logo intrinsic dimensions corrected (no Next/Image aspect warning); CSP now allows `worker-src 'self' blob:` so Sentry Replay workers start cleanly. |
| Typecheck | Passes. |

### Partial / not started

| Area | Gap |
| --- | --- |
| Candidate profile | Single legacy `resumeKey` upload; no CV library list, rename, default, replace, or delete UI. |
| Apply API | Accepts only `jobId` + `coverLetter`; does not accept `resumeId`, does not populate `resumeKey`, `resumeName`, or `profileSnapshot`. |
| Apply UI | Cover-letter-only dialog; no CV picker, profile preview, or post-submit snapshot confirmation. |
| Resume access | No `GET /api/applications/[id]/resume` presign route. |
| Inquiries | No `/api/job-inquiries`, no job-page contact actions, no admin/employer inboxes. |
| Applications review | Company scope exists, but reviewer UI does not surface the submitted CV/profile snapshot. |
| Verification | Dark/midnight visual pass, 320–1440 floating matrix, and production build still pending. |
| Images | Remaining Next/Image `sizes`/`priority` warnings to sweep. |

---

## 3. Security invariants (must hold in every endpoint)

1. **Server-derived identity.** Candidate id, company id, and storage ownership come from the verified Neon Auth JWT and the `users` row. Never trust client-supplied ids for ownership.
2. **Role gate.** Applying and inquiries require `role === 'jobSeeker'` (`applications:apply`, `storage:write`). Employers/recruiters/hiring managers/admins cannot create candidate records.
3. **Live jobs only.** Reject `status !== 'active'`, expired jobs, and demo-only listings with `409`.
4. **Immutable snapshots.** On submit, copy the selected CV key/name and the current profile fields into the application row. No joins for historical rendering.
5. **No public CVs.** Storage keys stay private. Reviewers get short-lived presigned URLs only after `canManageApplication()` succeeds.
6. **Tenant isolation.** Company feeds filter by `companies.employerId = user.id` or `users.companyId = user.companyId`; admin sees all. Every `[id]` route re-checks the row, not just the list.
7. **Idempotency.** Duplicate apply attempts return `409` with the existing application id; the DB unique index remains the final guard.
8. **Rate limits.** Apply: 10/min/user. Inquiries: 20/min/user. Resume writes: 60/min/IP. Storage uploads keep existing limits.
9. **Validation.** Zod schemas, UUID checks, 8,000-char cover letter cap, 180-char CV name cap, allow-listed file types/size.
10. **Audit trail.** Application `timelineEvents` gets a submit event; inquiries keep `createdAt`/`readAt`.

---

## 4. Work packages

### WP1 — Dashboard navigation polish (mostly done)

**Goal:** consistent, premium menu interaction across `/admin`, `/employer`, `/dashboard`, desktop and mobile.

Implemented:

- Shared `sidebarMenuButtonVariants` in `src/components/ui/sidebar.tsx`:
  - 200 ms color/shadow/transform transition.
  - Hover: 2 px translate, subtle border, accent background, shadow, icon scale 110%.
  - Active: primary tint, primary text, left indicator rail, semibold, icon primary.
  - Focus-visible ring; active press scale.
- Group labels: uppercase, tighter tracking, higher contrast.
- Collapsed-sidebar tooltips wired in:
  - `src/app/admin/admin-shell.tsx`
  - `src/app/employer/employer-shell.tsx`
  - `src/app/dashboard/dashboard-shell.tsx`
- Mobile bottom nav: 44 px targets, primary-tinted active pill, hover lift, `aria-current`.

Remaining:

- [ ] Visual QA at 320/375/768/1024/1440 px in light/dark/midnight.
- [ ] Confirm tooltips do not clip at the sidebar edge and do not appear on mobile sheet.
- [ ] Add `prefers-reduced-motion` guard if any motion feels excessive.
- [ ] Confirm active matching for nested routes (`/employer/settings?tab=...`, `/admin/blog/*`).

**Acceptance:** every menu item has a visible hover state, a clear active state, keyboard focus ring, and an accessible name; collapsed rail is usable.

---

### WP2 — Candidate CV library

**Goal:** replace the single legacy resume with a managed library.

Backend (exists, harden):

- [x] `GET/POST/PATCH/DELETE /api/candidate/resumes`.
- [ ] Add `GET /api/candidate/resumes/[id]/download` (or reuse storage presign with ownership check) so the client never constructs storage URLs.
- [ ] Enforce one default per user inside a transaction (already implemented; add a DB partial unique index if feasible).
- [ ] Reject uploads whose key does not belong to the caller (implemented via `ownsStorageKey`).
- [ ] Keep delete protection for CVs referenced by any application.

Frontend (`src/app/dashboard/profile/page.tsx`):

- [ ] New **CV library** card:
  - Upload (PDF/DOC/DOCX, ≤10 MB), progress, error toast.
  - List: name, size, uploaded date, default badge.
  - Actions: set default, rename inline, download/open, replace, delete (confirm dialog).
  - Empty state with clear CTA.
- [ ] After upload, POST metadata to `/api/candidate/resumes`, then refresh list.
- [ ] Replace legacy `resumeKey` block; keep a one-time migration path: if `users.resumeKey` exists and no library row, offer “Import current CV”.
- [ ] Persist profile bio/headline/skills/experience/education independently of CV actions.

**Acceptance:** a candidate can hold 3+ CVs, set any as default, rename, download, replace, and delete an unreferenced one; deleting a referenced CV is blocked with an explanatory message.

---

### WP3 — Apply flow with immutable snapshots

API (`src/app/api/applications/route.ts`):

- [ ] Accept `{ jobId, resumeId?, coverLetter? }`.
- [ ] Load the resume row by `id + userId`; reject unknown/foreign ids.
- [ ] Fallback: if no `resumeId`, use the default CV; if none, allow application without CV only if product approves (recommend requiring one).
- [ ] Load the caller's profile (`bio`, `professionalTitle`, `location`, `phone`, `skills`, `experience`, `education`).
- [ ] Insert `resumeKey`, `resumeName`, `profileSnapshot`, `coverLetter`, timeline event.
- [ ] Keep the unique `(jobId, applicantId)` guard and map violations to `409`.
- [ ] Return the created application plus the snapshot summary.

UI (`src/app/jobs/[id]/job-detail.tsx`):

- [ ] Apply dialog becomes a 3-step compact flow:
  1. Profile summary (name, headline, location, top skills) with “Edit profile” link.
  2. CV selector (default preselected, “Upload new” shortcut).
  3. Cover letter (optional, counter, validation).
- [ ] Show “You’ll apply with: <CV name>” and a snapshot notice.
- [ ] Disable submit while uploading/missing CV; inline errors.
- [ ] After success: success panel with status, CV used, and link to `/dashboard/applications`.
- [ ] Already-applied state: show status + “View application”, never re-open the form.
- [ ] Mobile sticky apply bar opens the same dialog.

**Acceptance:** submitted application stores exact CV name/key + profile snapshot; editing the profile afterward does not change the application detail; second submit is impossible.

---

### WP4 — Employer contact + inquiry logging

Job page (`src/app/jobs/[id]/job-detail.tsx`):

- [ ] Signed-in job seekers see, in the Apply card:
  - **Email us** (primary outline)
  - **Send WhatsApp message** (green/outline)
  - **See openings** (link to `/companies/[companyId]`)
- [ ] Buttons disabled with tooltip when the company has no admin-managed email/WhatsApp.
- [ ] Email/WhatsApp click:
  1. POST inquiry (channel, jobId, optional note).
  2. On success, open `mailto:`/`wa.me` deep link.
  3. On failure, keep the user on the page with a retry toast; do not open a dead link.
- [ ] Anonymous users are routed to `/login?next=/jobs/[id]`.
- [ ] Employers/admins do not see candidate contact actions.

API (`src/app/api/job-inquiries/route.ts`, new):

- `POST` body `{ jobId, channel: 'email' | 'whatsapp', note? }`
  - Auth + candidate role, live job, resolve company from job, insert, return `{ inquiry, deepLink }`.
- `GET ?scope=company` — company/admin feed with candidate, job, channel, createdAt, readAt; filter by tenant; limit 200; optional `unread=1`.
- `GET` (candidate) — own inquiry history (optional, for dashboard).
- `PATCH /api/job-inquiries/[id]` — mark read; tenant check.
- Deep links built server-side from admin-managed contact fields; never expose secrets.

**Acceptance:** every click creates exactly one inquiry visible to the right company and admin; deep link opens only after persistence; no cross-company leakage.

---

### WP5 — Admin and employer inquiry dashboards

Employer (`src/app/employer/inquiries/page.tsx`, new):

- [ ] Table/cards: candidate, job, channel icon, date, unread dot, note.
- [ ] Filters: unread, channel, job; mark-read action; empty state.
- [ ] Add “Inquiries” to employer sidebar (`src/app/employer/employer-shell.tsx`) and mobile nav if space allows.

Admin (`src/app/admin/inquiries/page.tsx`, new):

- [ ] All inquiries, company filter, channel filter, unread filter, pagination/limit.
- [ ] Row expands to candidate/job/company context.
- [ ] Add “Inquiries” to admin sidebar; optional unread count on the overview.

**Acceptance:** employer sees only its rows; admin sees all; mark-read persists; counts match DB.

---

### WP6 — Application review with CV + snapshot

- [ ] `GET /api/applications/[id]/resume` (new): `requireCapability('applications:read:company')` + `canManageApplication()`; return `{ url, name }` with short expiry; `404` if no CV.
- [ ] Extend `GET /api/applications` shape with `resumeName`, `profileSnapshot`, `coverLetter` (own + company scope; redact nothing for authorized reviewers).
- [ ] Employer applicant detail (`src/app/employer/applicants/*`): show snapshot, cover letter, “Open CV”, status timeline.
- [ ] Admin application views: same, with company context.
- [ ] Candidate `/dashboard/applications`: show CV used, cover letter, timeline, status.
- [ ] Ensure snapshot rendering handles missing/legacy fields gracefully.

**Acceptance:** authorized reviewer opens the exact submitted CV; unauthorized user gets `403`; legacy applications render without crashing.

---

### WP7 — Cross-theme, floating, and visual QA

- [ ] Company identity block (name, Verified employer, industry, location, website) in light/dark/midnight on:
  - `/companies/[id]` (Vodafone, Stanbic, MTN, etc.)
  - `/companies` cards
  - job detail company header
- [ ] Floating matrix at 320/375/768/1024/1440:
  - FloatingDock, WhatsApp pill/notice, AI chat launcher/panel, AdPanel (≥xl), toasts, sticky apply bar, mobile bottom nav, cookie/consent surfaces.
  - Assert no overlap via bounding-box checks and screenshots.
- [ ] WhatsApp notice copy “Joining on W…” with local icon, no duplicates.
- [ ] “Live now” logos marquee left-to-right; Stop permanently dismisses hired notifications.
- [ ] Rectangular badges use `6%` radius; semantic circles remain circles.
- [ ] No AI-looking avatars/icons in Abena chat.
- [ ] Hero search: keyword submit, location chips (incl. Remote → `types=Remote`), responsive at all breakpoints.
- [ ] Jobs by Location: 16 regions, no Remote/All/Explore everywhere, zero-count regions preserved, images 50% smaller.
- [ ] Image warning sweep: add `sizes`/`priority` where appropriate.

**Acceptance:** screenshots + DOM geometry checks pass in all three themes and five widths; no console errors.

---

### WP8 — Quality gates and release

- [ ] `npm run typecheck`
- [ ] `npm run lint` — currently blocked: `next lint` reports “ESLint must be installed”. Install `eslint` + `eslint-config-next` as dev dependencies before using this gate; keep `.eslintrc.json` untracked.
- [ ] `npm run build` (production, nonce CSP)
- [ ] `scripts/smoke-test.ps1` against a production build
- [ ] Targeted API tests:
  - apply without CV → `400`
  - apply with foreign resume id → `403/404`
  - duplicate apply → `409`
  - inquiry as employer → `403`
  - employer A reading employer B inquiry → `403`/empty
  - resume presign as unrelated user → `403`
- [ ] Browser verification of candidate, employer, admin flows with a real Neon Auth test account.
- [ ] Commit intended files only; push; verify Vercel deployment if URL/access available.

---

## 5. API contract summary

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/candidate/resumes` | `storage:write` | List caller CVs with presigned URLs |
| POST | `/api/candidate/resumes` | `storage:write` | Register uploaded CV |
| PATCH | `/api/candidate/resumes` | `storage:write` | Rename / set default |
| DELETE | `/api/candidate/resumes` | `storage:write` | Delete unreferenced CV |
| POST | `/api/applications` | `applications:apply` | Apply with `resumeId` + snapshot |
| GET | `/api/applications?scope=company` | `applications:read:company` | Tenant-scoped review feed |
| GET | `/api/applications/[id]/resume` | `applications:read:company` + manage check | Presign submitted CV |
| PATCH | `/api/applications/[id]` | `applications:review` | Status transition + timeline |
| POST | `/api/job-inquiries` | `applications:apply` | Persist inquiry, return deep link |
| GET | `/api/job-inquiries?scope=company` | `applications:read:company` | Company/admin inbox |
| PATCH | `/api/job-inquiries/[id]` | `applications:read:company` | Mark read |

---

## 6. UI file map

| Surface | File |
| --- | --- |
| Sidebar primitives | `src/components/ui/sidebar.tsx` |
| Admin nav | `src/app/admin/admin-shell.tsx` |
| Employer nav | `src/app/employer/employer-shell.tsx` |
| Candidate nav | `src/app/dashboard/dashboard-shell.tsx` |
| Mobile nav | `src/components/shared/mobile-bottom-nav.tsx` |
| Candidate profile + CV library | `src/app/dashboard/profile/page.tsx` |
| Job detail + apply + contact | `src/app/jobs/[id]/job-detail.tsx` |
| Candidate applications | `src/app/dashboard/applications/page.tsx` |
| Employer applicants | `src/app/employer/applicants/*` |
| Employer inquiries (new) | `src/app/employer/inquiries/page.tsx` |
| Admin inquiries (new) | `src/app/admin/inquiries/page.tsx` |
| Company profile | `src/app/companies/[id]/page.tsx` |
| Company card | `src/components/company-card.tsx` |
| Floating system | `src/components/shared/floating-dock.tsx`, `dynamic-widgets-wrapper.tsx`, `ad-panel.tsx`, `ui/toast.tsx` |
| Hero/search | `src/components/premium-hero-slider.tsx`, `hero-search-form.tsx` |

---

## 7. Sequencing and estimates

| Order | Package | Depends on | Focused effort |
| --- | --- | --- | --- |
| 1 | WP1 nav polish (done) + QA | — | 0.5 day |
| 2 | WP2 CV library UI + download route | schema/API (done) | 1.5 days |
| 3 | WP3 apply snapshots | WP2 | 1.5 days |
| 4 | WP4 inquiry API + job actions | WP3 types | 1 day |
| 5 | WP5 employer/admin inboxes | WP4 | 1.5 days |
| 6 | WP6 review + resume access | WP3, WP5 | 1 day |
| 7 | WP7 cross-theme/floating/visual QA | all UI | 1.5 days |
| 8 | WP8 quality gates + release | all | 1 day |

Total: roughly 9–10 focused engineering days, assuming a working Neon Auth admin/employer test account.

---

## 8. Test matrix

### Roles

- Anonymous
- Job seeker (no CV, 1 CV, multiple CVs)
- Employer owner
- Employer teammate (recruiter/hiring manager)
- Employer from a different company
- Admin

### Scenarios

1. Candidate uploads two CVs, sets the second default, applies with the first.
2. Candidate edits bio after applying; application snapshot is unchanged.
3. Candidate applies twice; second attempt returns `409` and UI shows status.
4. Candidate deletes an unreferenced CV; referenced CV delete is blocked.
5. Candidate clicks Email us; inquiry row exists before `mailto:` opens.
6. Candidate clicks WhatsApp; inquiry row exists before `wa.me` opens.
7. Employer A cannot see Employer B inquiries/applications/CVs.
8. Admin sees all inquiries and can mark read.
9. Expired job rejects apply/inquiry.
10. Collapsed sidebar tooltips, keyboard navigation, mobile sheet.
11. Light/dark/midnight company header contrast.
12. Floating surfaces at 320/375/768/1024/1440.

---

## 9. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Storage keys leak via client-built URLs | Always presign server-side after an ownership/authorization check. |
| Legacy `users.resumeKey` conflicts with library | One-time import prompt; library becomes source of truth; keep legacy fallback for old applications. |
| Snapshot grows large | Cap arrays/lengths; store only display-relevant fields; 8 KB cover letter cap. |
| Cross-tenant leakage | Central `canManageApplication()`/tenant filter helpers; test with two companies. |
| Deep link opens before persistence | Await POST, then `window.location.assign`; show retry on failure. |
| Duplicate inquiries from double click | Disable button in-flight; rate limit; optional idempotency window. |
| CSP/nonce hydration regressions | Keep dev policy relaxed; production nonce + `strict-dynamic`; verify build. |
| Floating overlap regressions | Shared offset variables; geometry assertions in browser QA. |

---

## 10. Immediate next actions

1. Finish WP2: CV library card on `/dashboard/profile` and a server-side download route.
2. Finish WP3: `resumeId` + snapshot in `POST /api/applications`, then the 3-step apply dialog.
3. Add WP4 inquiry API + job-page contact buttons.
4. Add WP5 employer/admin inquiry pages and navigation entries.
5. Run WP7/WP8 verification, then commit the intended batch.

---

## 11. Commit checklist

- [ ] `git status` contains only intended files.
- [ ] `.eslintrc.json` remains untracked/excluded.
- [ ] Migration + snapshot + journal included.
- [ ] `docs/MASTER_IMPLEMENTATION_PLAN.md` and `docs/SIGNED_IN_APPLICATION_PLAN.md` included.
- [ ] Typecheck, lint, build, smoke pass.
- [ ] Commit message: `feat: candidate CV library, application snapshots and employer inquiries`.
