# UI Improvements — Next 100

Prepared: 27 November 2026
Scope: grounded in the current codebase (`src/app/**`, `src/components/**`, [globals.css](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/globals.css), [tailwind.config.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/tailwind.config.ts)). Items marked **(verified)** are tied to a file read during this pass.

Related docs: [UI_IMPROVEMENTS_200.md](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/docs/UI_IMPROVEMENTS_200.md), [UI_FIX_SUGGESTIONS.md](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/docs/UI_FIX_SUGGESTIONS.md), [PRODUCTION_READINESS_AND_500_IMPROVEMENTS.md](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/docs/PRODUCTION_READINESS_AND_500_IMPROVEMENTS.md).

---

## What next (the short answer)

The UI does not need a redesign. It needs **honesty and wiring**, in this order:

1. **Kill the fake signals.** **(verified)** The hero advertises a hard-coded "3400+ Job openings" ([page.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/page.tsx#L133)) and every job card shows an invented `85% Match` ([job-card.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/components/job-card.tsx#L19)). These are the most damaging UI elements on the site — they erode trust the moment a user notices. This is the single highest-value first fix.
2. **Fix the real bugs** (#94 sidebar tokens are undefined; #15 nav points at an admin route; #33 salary parsing is brittle).
3. **Make the shells real** — homepage/job board read from Postgres, then the UI polish below actually matters.
4. **Then** work the list top-to-bottom by section; most items are small.

Full list below, grouped and numbered 1–100.

---

## A. Homepage & hero (1–12)

1. **(verified)** Replace the hard-coded "3400+ Job openings" pill with a real count from the DB, or remove it — [page.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/page.tsx#L133).
2. **(verified)** Make the hero section a Server Component; only the search form needs `'use client'` — the whole page is currently client-rendered.
3. **(verified)** Drop `ssr: false` on `HeroSearchForm`, `SubscriptionSection` and `Testimonials` — they render nothing to crawlers and cause content pop-in ([page.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/page.tsx#L18-L43)).
4. Replace the generic skeleton placeholders under those dynamic imports with fixed-height blocks that match final layout to avoid CLS.
5. **(verified)** Replace the dark `/60` hero overlay with a gradient scrim so the `text-primary` accent stays legible across all hero photos — [page.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/page.tsx#L104).
6. Add a subtle scroll cue / "browse jobs" affordance below the hero so the fold isn't a dead end.
7. **(verified)** Replace the decorative `PlaceHolderImages` avatars + fake "3400+" with a real "trusted by N employers" proof strip once data exists.
8. Give the hero H1 an accessible, non-animated fallback (currently pure `animate-in` — fine, but confirm it renders instantly with reduced motion).
9. Add a lightweight client-side image `sizes` audit for the hero (`sizes="100vw"` is correct — verify no other full-bleed images omit it).
10. Reduce the 11 stacked homepage sections — collapse `VolunteerSection` + `JobsByLocation` behind a "More ways to work" tab set to shorten the page.
11. Add a sticky in-page section nav (Home / Jobs / Companies / Blog / FAQ) for long-page orientation.
12. Add `loading.tsx` for the homepage route so navigation shows a skeleton rather than a blank frame.

## B. Job board, search & filters (13–26)

13. Add an active-filter summary bar ("React · Accra · Full-time") with one-click removal.
14. Show a live result count that updates as filters change.
15. **(verified)** Fix the header "Resources" group linking to `/admin/api-status` — a public nav must not point at an admin route — [header.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/components/shared/header.tsx#L73).
16. Persist filters in the URL so results are shareable and back-button safe.
17. Add skeleton rows on the job list while results load.
18. Add a "no results" state with suggested filters rather than an empty grid (`no-results.tsx` exists — verify it is wired).
19. Add sort controls (Newest / Salary / Relevance) as a segmented control, not a select.
20. Add a "save this search" affordance next to the filter bar for signed-in users.
21. Make the filter panel a slide-over on mobile instead of inline stacking.
22. Add filter chips that collapse on mobile with a "3 filters" summary.
23. Add a map toggle for location filtering.
24. Add "posted within" (24h / 7d / 30d) as a first-class filter.
25. Add "remote / hybrid / on-site" as explicit pills — currently implied by type only.
26. Add an infinite-scroll sentinel with a manual "Load more" fallback for accessibility.

## C. Job card & job detail (27–38)

27. **(verified)** Remove or clearly label the fabricated `85% Match` badge — [job-card.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/components/job-card.tsx#L19).
28. **(verified)** Replace `job.salaryRange.split(' - ')` with a structured salary field; the current parsing breaks on single values and non-breaking dashes — [job-card.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/components/job-card.tsx#L100).
29. Make the whole card clickable, not just the title, while keeping the "Apply Now" button as a distinct target.
30. Add a company logo fallback (initials avatar) — cards with no matching placeholder image currently render no logo.
31. **(verified)** Give the logo container a fixed `sizes` on `next/image` `fill` to avoid over-fetching — [job-card.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/components/job-card.tsx#L27).
32. Reduce the card's hover treatment (border + ring + translate + shadow) to two signals max — currently four compete.
33. Add "Saved" bookmark state on the card itself, not only on the detail page.
34. Add a "New" badge for jobs posted in the last 48h.
35. Show "Applicants: N" or "Be an early applicant" to drive urgency honestly.
36. On the detail page, add a sticky apply bar on mobile.
37. Add an apply-confirmation state with next steps (what happens now, expected response time).
38. Add "similar jobs" and "company jobs" rails on the detail page.

## D. Companies & public profiles (39–46)

39. **(verified)** Add a company logo fallback and consistent card height in `top-companies` / `company-card`.
40. Add a company "open roles" count on each company card.
41. Add a company header banner + verified badge on the company detail page.
42. Add tabs on company pages: About / Jobs / Reviews / Photos.
43. Add an empty state for companies with no active roles.
44. Add a "follow company" affordance (with a graceful signed-out prompt).
45. Add company size / industry / founded meta chips.
46. Add a "report this listing" link on company and job pages.

## E. Auth (login & register) (47–56)

47. **(verified)** Confirm the social/"continue with" options removed from login are also gone from register (no dead buttons).
48. **(verified)** Move the password-visibility toggle into the input via `password-input.tsx` consistently across login and register.
49. Add an inline password-strength meter on register (not a modal).
50. Add field-level validation feedback that appears on blur, not only on submit.
51. Add a "check your email" confirmation screen with resend + cooldown.
52. Add a "forgot password" entry point with its own route.
53. Add a `next`/return-to hint so users know where they'll land after signing in.
54. Add clear role-split copy: "I'm hiring" vs "I'm looking for work" as a segmented choice before the form.
55. Add error states for wrong credentials that don't reveal whether an email exists.
56. Add a post-sign-up onboarding step (profile basics) rather than dumping the user on an empty dashboard.

## F. Job seeker dashboard (57–66)

57. **(verified)** Replace dummy aggregates in `/dashboard` with real numbers or explicit "demo data" labels.
58. Add a profile-completeness meter with "what's missing" actions.
59. Add an applications kanban/stepper (Applied → Viewed → Interview → Offer) with counts.
60. Add empty states with a single primary CTA for each dashboard widget.
61. Add a "recommended for you" rail with an honest reason ("because you saved X").
62. Add a saved-jobs tab with bulk remove.
63. Add notification preferences inline (email/WhatsApp/SMS toggles) — the settings page exists; verify persistence.
64. Add a resume/attachment manager with upload progress and delete.
65. Add a "job alerts" builder (keywords + location + cadence).
66. Add a sticky dashboard sub-nav (Overview / Applications / Saved / Profile / Settings).

## G. Employer portal (67–78)

67. **(verified)** Replace dummy applicant/job rows in `/employer/**` with real data.
68. Add a job-post wizard with a live preview pane before publish.
69. Add inline validation + character counters in the post-a-job form.
70. Add "save draft" and "duplicate job".
71. Add a pipeline board for applicants with drag-free stage buttons (keyboard-accessible).
72. Add candidate cards with match reasons (skills overlap), not a bare score.
73. Add bulk actions (shortlist / reject) with a confirmation dialog (`bulk-selection-bar.tsx` exists).
74. Add a rejection-message template picker with a "be kind" default.
75. Add an interview-scheduling panel (date, time, meeting link).
76. Add employer analytics as real charts with a month selector (Recharts is already a dependency).
77. Add a company-profile editor with logo upload and preview.
78. Add a billing/plan status card on the employer dashboard.

## H. Admin (79–86)

79. **(verified)** Replace dummy rows in `/admin/**` (users, jobs, companies, moderation) with real data and real counts.
80. Add a moderation queue with approve/reject + reason, keyboard-operable.
81. Add a global search/shortcut palette (Cmd/Ctrl-K) for admin navigation.
82. Add destructive-action confirmations with typed confirmation for irreversible ops.
83. Add an audit-log viewer (who changed what, when).
84. Add consistent data-table affordances (sort, filter, pagination) via `data-table-controls.tsx` everywhere.
85. Add a visible "you are in admin mode" banner to prevent accidental edits.
86. Add export-to-CSV on every admin table.

## I. Navigation, header, footer & mobile (87–93)

87. **(verified)** Default the mobile accordions to collapsed rather than `open`, so the drawer isn't a wall of text — [header.tsx](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/components/shared/header.tsx#L273).
88. Add a persistent "Post a job" primary CTA in the header for employer-intent visitors.
89. Add breadcrumbs on all deep pages (component exists — verify coverage on jobs/companies/blog).
90. **(verified)** Audit the overlapping floating widgets (`ai-support-widget`, `whatsapp-widget`, `linkedin-floating-button`, `scroll-to-top-button`) so they don't stack in the same corner on mobile.
91. Add a footer newsletter form with inline success/error (currently subscription is a whole section).
92. Add sitemap-style footer columns with the main hubs (Jobs by category, by location, companies).
93. Add "skip to content" verification on every layout (component exists) and ensure the target `id="main-content"` is on all pages.

## J. Design system, theming, motion & consistency (94–100)

94. **(verified) Bug:** Tailwind references `--sidebar-background` and friends, but none are defined in [globals.css](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/src/app/globals.css) — the sidebar renders with undefined colours. Define the sidebar token set for light, dark and midnight.
95. **(verified)** Standardise card radii: the design token is `--radius: 1rem` but components hard-code `rounded-2xl`/`rounded-[3rem]` — pick one scale.
96. **(verified)** Consolidate ad surfaces (`ad-panel`, `ad-slider`, `company-ads`) behind one component and apply a global "reduce ads in content" rule.
97. Add a `prefers-reduced-transparency` fallback for the many `backdrop-blur` surfaces (header, drawers, cards).
98. Add motion tokens (duration/easing) instead of ad-hoc `duration-1000`/`duration-300` values, and cap the hero animations.
99. **(verified)** Replace the 120s infinite marquee (`live-activity-bar`) with a pause-by-default control and ensure it never announces content on loop to screen readers — [tailwind.config.ts](file:///c:/Users/ah/Desktop/c_works/chapelhill/jobs_plateform/tailwind.config.ts#L161).
100. Add a single visual-regression + axe pass over the top 12 routes before any UI change ships, so polish doesn't silently regress accessibility.

---

## Suggested sequencing

- **Fix now (trust + bugs):** #1, #27, #15, #94, #33, #57, #67, #79.
- **Fast wins (a day):** #13, #18, #20, #48, #60, #73, #86, #87, #89.
- **Structural (needs data wiring):** #2, #3, #58, #59, #71, #76, #80, #84.
- **Polish (last):** #5, #32, #47, #95, #97, #98, #99.

*Generated from source inspection on 27 November 2026. Not validated against a running deployment.*
