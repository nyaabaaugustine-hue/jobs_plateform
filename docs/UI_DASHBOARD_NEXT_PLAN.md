# Dashboard next plan — consistency, formatting, accessibility and feedback

Follow-up to `docs/UI_ROLLOUT_PLAN.md` (phases 1–9 complete) and `docs/UI_IMPROVEMENTS_200.md`.

**Scope rule:** security-question-related work remains **explicitly out of scope** for every batch.

**Verification gate:** `npm --prefix jobs_plateform run typecheck` after every batch. A tester pass (typecheck + production build attempt + route/static audit) runs at the end. Tooling/design/product-dependent items that cannot be safely implemented in code are recorded in `docs/UI_TESTER_FEEDBACK_100.md`.

## Planned batches

| Batch | Scope | Items (checklist) | Status |
| --- | --- | --- | --- |
| 10A | Sign-out and shell navigation consistency | 122, 123, 136, 138 | ✅ |
| 10B | Shared formatters: currency, number, percent, date, relative time | 48, 49, 50, 161, 162, 175 | 🟨 Partial |
| 10C | Layout rhythm: heading order, content width, sidebar collapse, container system, sticky-header offsets | 42, 74, 81, 82, 83, 93, 94, 99 | 🟨 Partial |
| 10D | Forms: shared `FormField`, blur validation, double-submit guards, unsaved changes, input/radius metrics | 105, 109, 110, 111, 141, 142, 145, 150, 153, 157 | ⬜ |
| 10E | Responsive tables/charts, safe-area insets, image aspect ratios | 86, 87, 88, 89, 90, 118 | ⬜ |
| 10F | Feedback/interaction polish: toast dedupe, recent searches, bookmark affordance, saved cards, relative dates everywhere | 156, 159, 163, 162 | 🟨 Partial |
| 11A | Theme/contrast code work: semantic colour tokens, chart ramp, placeholder/disabled contrast, print stylesheet, `prefers-contrast` | 15, 16, 17, 29, 30, 31, 33, 34, 38, 39, 40, 197 | 🟨 Partial |
| 11B | Typography tokens: fluid headings, line-height, tracking, truncation, `text-wrap`, 16px mobile inputs | 41, 43, 44, 45, 46, 47, 52, 53, 54, 55, 56, 57 | 🟨 Partial |
| 11C | Accessibility: alt text, mega-menu keyboard, scroll lock, ad panel focus, AI chat keyboard, accessibility statement | 65, 66, 68, 71, 72, 77, 78, 80 | ⬜ |
| 11D | Component/navigation consistency: buttons, brand variant, tabs, avatars, auth CTA/account menu, drawer, footer, command palette, activity bar dismissal, 404/500, link affordance | 101, 102, 106, 107, 114, 115, 124, 125, 126, 127, 128, 129, 133, 134, 135, 140 | 🟨 Partial |
| 11E | Data display: real KPIs where data exists, salary period clarity, JSON-LD, application timeline, kanban list alternative, privacy masking | 161, 165, 166, 167, 168, 169, 177, 179 | ⬜ |
| 11F | Performance/polish: motion budget, LCP image hints, below-fold imports, image aspect ratios | 118, 182, 185, 186 | ⬜ |
| 12 | Tester verification + 100-item feedback report | — | 🟨 Partial |

Items that need design assets, CI configuration, product decisions, or external services are **not** forced into the code batches; they are written up as actionable tester feedback with owner/status fields.

## Acceptance criteria

- Every batch ends with a passing `npm run typecheck`.
- Default theme remains white/light on first load; manual theme choice is preserved.
- Dashboard shells keep one `main#main-content`, labelled navigation, and working sign-out.
- All dashboard/employer/admin numeric and date output uses the shared formatters.
- No new security-question UI, copy, routes, or data appears.
- Final feedback report contains exactly 100 numbered, actionable items with severity, area, evidence and recommended fix.

## Implementation notes (2026-11-27)

- **10A complete.** All three shells now use `src/components/shared/sign-out-button.tsx`, nav labels are aligned with page titles, and shell content uses `mx-auto max-w-[1400px]`.
- **Auth redirect loop fixed.** The Neon Auth cookie lives on the auth-server domain, so `/login?next=/dashboard` could loop. A verified first-party cookie bridge was added at `/api/auth/session`, backed by `src/lib/session-cookie.ts`, and consumed by `src/middleware.ts` and `src/lib/auth-session.ts`. Login/register now use full navigation after bridging; login can also resume an existing Neon session when `?next=` is present. Invalid tokens receive `401`; unauthenticated `/dashboard` still receives `307` to `/login?next=%2Fdashboard`.
- **10B/10C/10F/11A/11B/11D partial.** Shared formatters, fluid headings, semantic tokens, print/`prefers-contrast` CSS, rewritten header/footer, legal pages and the LinkedIn floating button are in place; remaining sites are recorded in the feedback report.
- **12 partial.** `docs/UI_TESTER_FEEDBACK_100.md` contains exactly 100 numbered findings with severity, area, evidence, recommended fix and status, and excludes security-question work. `npm run typecheck` passes and static route checks were performed. A production build, browser automation, axe/Lighthouse and screenshot baselines were not run in this environment; those items remain Open or Deferred in the report.
- Security-question-related work remains untouched in every batch and in the feedback report.
