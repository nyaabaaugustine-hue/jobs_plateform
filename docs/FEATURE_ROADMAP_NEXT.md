# Feature Roadmap — Next Batch (101+)

**Prepared:** 30 November 2026
**Source list:** [UI_IMPROVEMENTS_100_NEXT.md](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/docs/UI_IMPROVEMENTS_100_NEXT.md) (items 1–100) + [UI_TESTER_FEEDBACK_100.md](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/docs/UI_TESTER_FEEDBACK_100.md) + [MASTER_IMPLEMENTATION_PLAN.md](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/docs/MASTER_IMPLEMENTATION_PLAN.md).

**Purpose:** the original "Next 100" audit list is largely consumed. This roadmap proposes the **next numbered batch of features (101+)** to keep shipping value, and sequences the highest-priority first.

---

## Proposed new list — Batch 101: Real Signals & AI Job Matching (start here)

| Item | Scope | Source |
|---|---|---|
| **#101** | Kill fabricated match signals — replace fake `85%`-style badges / mock AI recommendations with honest skill-overlap scoring (`src/lib/job-match.ts`) | UI_100_NEXT #27, #57, #100; MASTER WP "AI" |
| **#102** | Wire real dashboard KPIs to APIs (jobs/applications/users/saved-jobs) and retire dummy aggregates | UI_TESTER #7, #8, #9, #11, #12, #100 |
| **#103** | Job alerts engine — saved searches → email/WhatsApp digests (extends #65) | UI_100_NEXT #65; MASTER future scope |
| **#104** | Employer hiring pipeline — stage progression + interview scheduling panel | UI_TESTER #71–75 |
| **#105** | Candidate onboarding wizard — profile completeness meter + "what's missing" | UI_100_NEXT #56, #58; MASTER WP1 |

### Batch 101 — Implementation plan (completed)

**Goal:** make every match score the platform shows **derivable and honest**, starting with the job detail page.

1. **Create `src/lib/job-match.ts`** — pure, testable scoring:
   - `normalizeSkill`
   - `calculateJobMatch(candidateSkills, jobSkills) → { score, matchedSkills, missingSkills } | null`
   - Score = % of the job's required skills matched by the candidate; null when no data.
2. **Wire into `src/app/jobs/[id]/job-detail.tsx`:**
   - Load candidate skills for signed-in `jobSeeker` users (`GET /api/users/me`).
   - Derive match via `calculateJobMatch`.
   - Render honest "Profile match" block: score, matched/missing skills, copy that it's skill-overlap based.
3. **Verify** with `npm run typecheck`; commit; push.

**Status:** ✅ Implemented in commit `d79289e` — honest skill-overlap scoring live on the job detail page.

### Batch 102 — Queued next

- **#102** Wire real dashboard KPIs to APIs (jobs/applications/users/saved-jobs) and retire dummy aggregates.

### Batch 102+ (queued)
- Real KPI wiring across shells (admin/employer/dashboard).
- Job alerts persistence + notifications.
- Interview scheduling.

---

## Acceptance criteria for Batch 101

- No component renders a fabricated match score for a real candidate.
- Score shown = skill-overlap calc from real profile data.
- Works for signed-out users (no score / honest empty state).

## Next actions

1. ✅ Write plan doc (this file).
2. ✅ Implement Batch 101 (#101) — honest job match scoring (commit `d79289e`).
3. 🟨 Implement Batch 101 (#102) — real dashboard KPI wiring (in progress: admin analytics wired to `/api/admin/overview` via commit `da86856`; remaining hardcoded values in admin financials, employer settings invoices, checkout/pricing).
4. ⬜ Implement Batch 102 (#103) — job alerts.
