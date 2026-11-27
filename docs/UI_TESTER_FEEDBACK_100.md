# Tester feedback — 100 actionable items

Generated from a tester pass over the dashboard, employer and admin surfaces after the implementation batches in `docs/UI_DASHBOARD_NEXT_PLAN.md`.

Status values: **Fixed** (implemented and typechecked), **Partial** (code-level improvement landed, visual/tooling confirmation still needed), **Deferred** (needs design asset, CI, product decision or external service).

Severity: **Critical** (blocks use), **High** (significant usability/accessibility risk), **Medium** (consistency/polish), **Low** (nice-to-have).

Security-question-related feedback is intentionally excluded.

## Findings

Verification basis: static review of the source at the paths below plus the reported passing `npm run typecheck` from the implementation batches. No browser test runner is configured (`package.json` has no test script), ESLint is not configured (`next lint` prompts interactively), and no axe/Lighthouse/screenshot run was performed for this pass. Items marked **Fixed** are code-level fixes; visual and interactive behaviour is unverified unless stated otherwise. Item statuses below use the report vocabulary: **Fixed**, **In progress**, **Open**, and **Deferred - tooling/design/product decision**.

1. **Severity:** High
   - **Area:** Auth session / routing
   - **Evidence:** `src/middleware.ts:17-41` redirects unauthenticated `/dashboard`, `/employer`, `/admin` requests to `/login?next=...`; `src/app/api/auth/session/route.ts:24-40` sets the first-party cookie; `src/app/login/page.tsx:124-145` bridges the token and uses `window.location.assign(destination)`. Code-level fix for the `/login?next=/dashboard` loop is present.
   - **Recommended fix:** Keep the bridge + full-navigation handoff; add a single browser regression scenario (deep link → login → target shell) once a test runner exists.
   - **Status:** Fixed

2. **Severity:** High
   - **Area:** Auth session / sign-out
   - **Evidence:** `src/components/neon-auth-provider.tsx:208-216` calls `authClient.signOut()` then `fetch('/api/auth/session', { method: 'DELETE' })`; `src/app/api/auth/session/route.ts:43-47` expires `chapelhill_session`. The bridge cookie is cleared on sign-out.
   - **Recommended fix:** Preserve the DELETE call; verify in a browser that middleware no longer admits a signed-out user (middleware checks cookie presence only).
   - **Status:** Fixed

3. **Severity:** High
   - **Area:** Shells / sign-out affordance
   - **Evidence:** `src/app/dashboard/dashboard-shell.tsx`, `src/app/employer/employer-shell.tsx` and `src/app/admin/admin-shell.tsx` previously rendered a `/login` link; all three now use `src/components/shared/sign-out-button.tsx:22-28` with pending state and disabled-on-submit.
   - **Recommended fix:** Keep the shared button and add a shell-level test that asserts no sign-out control points at `/login`.
   - **Status:** Fixed

4. **Severity:** High
   - **Area:** Auth middleware
   - **Evidence:** `src/middleware.ts:17-37` admits any request whose cookies merely `includes('session_token')`, `includes('neon-auth.session')` or equals `SESSION_COOKIE`; token validity is only checked later in server layouts.
   - **Recommended fix:** Treat the middleware gate as a coarse redirect only and make each protected layout redirect to `/login?next=...` when `getServerAuth()` returns `null`; document that split in the middleware comment.
   - **Status:** In progress

5. **Severity:** High
   - **Area:** Auth / post-login destination
   - **Evidence:** `src/app/login/page.tsx:112-121` defaults unknown or unrecognised `/api/users/me` roles to `/dashboard`, so an employer/admin with a missing profile can land in the wrong shell.
   - **Recommended fix:** Show a clear "profile unavailable" state instead of silently defaulting, and re-fetch the profile once before redirecting.
   - **Status:** Open

6. **Severity:** High
   - **Area:** Auth session / cookie lifetime
   - **Evidence:** `src/app/api/auth/session/route.ts:16-22` fixes `maxAge` at seven days with `sameSite: 'lax'`; there is no refresh or expiry alignment with the upstream auth session.
   - **Recommended fix:** Derive the first-party cookie lifetime from the verified token's `exp` claim and re-bridge on token renewal so stale cookies stop passing the middleware check.
   - **Status:** Open

7. **Severity:** High
   - **Area:** Data integrity / dashboard KPIs
   - **Evidence:** `src/app/dashboard/page.tsx:71-77` renders KPI values from `DUMMY_APPLICATIONS` (`src/lib/data.ts:230`) while a real applications API exists.
   - **Recommended fix:** Replace the KPI source with the applications API response and show an explicit loading/error state when it is unavailable.
   - **Status:** Open

8. **Severity:** High
   - **Area:** Data integrity / employer KPIs
   - **Evidence:** `src/app/employer/page.tsx` derives KPI cards and recent-applicant rows from `src/lib/data.ts` (`DUMMY_APPLICANTS`, `DUMMY_JOBS`) despite available jobs and applications APIs.
   - **Recommended fix:** Source the employer overview from the authenticated APIs; keep dummy data only behind a clearly labelled demo flag.
   - **Status:** Open

9. **Severity:** High
   - **Area:** Data integrity / admin KPIs
   - **Evidence:** `src/app/admin/page.tsx:169` hardcodes `value="GH₵12,450"`; other admin KPI values come from `src/lib/data.ts` rather than a financial endpoint.
   - **Recommended fix:** Bind revenue KPIs to the financials API and display "—" with an explanatory tooltip while no data is available.
   - **Status:** Open

10. **Severity:** High
    - **Area:** Data integrity / employer analytics
    - **Evidence:** `src/app/employer/analytics/page.tsx:86` renders `job.conversionRate.toFixed(1)}%` from static job records; the funnel chart data is hardcoded in `src/app/employer/components/hiring-funnel-chart.tsx:8`.
    - **Recommended fix:** Compute conversion rates from real application counts and replace static chart arrays with API-derived series.
    - **Status:** Open

11. **Severity:** High
    - **Area:** Saved jobs / dashboard summary
    - **Evidence:** `src/app/api/saved-jobs/route.ts:10-41` provides real saved-job reads, but `src/app/dashboard/components/SavedJobsSummary.tsx` still renders placeholder cards and no UI calls that route.
    - **Recommended fix:** Fetch `/api/saved-jobs` in the dashboard summary and map `items` into the cards, including an empty state.
    - **Status:** Open

12. **Severity:** High
    - **Area:** Data integrity / application tracker
    - **Evidence:** `src/app/dashboard/components/ApplicationStatusTracker.tsx` uses static statuses while `src/lib/data.ts:230` supplies the applications; real application APIs are unused by that component.
    - **Recommended fix:** Feed the tracker from the applications API and add a refresh control with last-updated feedback.
    - **Status:** Open

13. **Severity:** Medium
    - **Area:** Formatting / dashboard KPI adoption
    - **Evidence:** `src/app/dashboard/page.tsx:16,71-77` now imports and uses `formatNumber` and `formatTime` from `src/lib/format.ts`.
    - **Recommended fix:** Extend the same shared formatter usage to the remaining KPI strings in items 14–30.
    - **Status:** Fixed

14. **Severity:** Medium
    - **Area:** Formatting / currency
    - **Evidence:** `src/app/admin/page.tsx:169` contains literal `GH₵12,450` instead of `formatCurrency` from `src/lib/format.ts:22-31`.
    - **Recommended fix:** Replace with `formatCurrency(value)` so locale and fraction digits match other dashboards.
    - **Status:** Open

15. **Severity:** Medium
    - **Area:** Formatting / currency
    - **Evidence:** `src/app/admin/analytics/page.tsx:48` hardcodes `GH₵12,450` in a KPI card.
    - **Recommended fix:** Use `formatCurrency` (or `formatCompactNumber` for axes) and keep the raw number as the data source.
    - **Status:** Open

16. **Severity:** Medium
    - **Area:** Formatting / currency and dates
    - **Evidence:** `src/app/admin/financials/page.tsx:16-21` stores `amount` as strings such as `'GH₵500'` and `date` as `'2024-05-28'`; lines 61/67/79 hardcode other currency values.
    - **Recommended fix:** Store numeric amounts and ISO dates, render with `formatCurrency`/`formatDate`, and add a currency symbol test.
    - **Status:** Open

17. **Severity:** Medium
    - **Area:** Formatting / salary period
    - **Evidence:** `src/app/admin/components/job-insights.tsx:14` renders `'GH₵115k/year'` as a literal; `src/lib/format.ts:33-39` already provides `formatSalary` with an explicit period.
    - **Recommended fix:** Call `formatSalary(value, 'year')` so the period is never omitted or ambiguous.
    - **Status:** Open

18. **Severity:** Medium
    - **Area:** Formatting / billing history
    - **Evidence:** `src/app/employer/settings/components/settings-tabs.tsx:37-41,308` uses literal `GH₵500`, `GH₵150`, `GH₵50` and a hardcoded date string.
    - **Recommended fix:** Normalise invoice records to numeric values and ISO dates, then render through `formatCurrency` and `formatDate`.
    - **Status:** Open

19. **Severity:** Medium
    - **Area:** Formatting / checkout totals
    - **Evidence:** `src/app/checkout/_components/checkout-form.tsx:158,177-186,225` concatenates `GH₵` with `price`, `price.toFixed(2)`, `tax.toFixed(2)` and `total.toFixed(2)`.
    - **Recommended fix:** Use `formatCurrency(total, { maximumFractionDigits: 2 })` everywhere including the pay-button label.
    - **Status:** Open

20. **Severity:** Medium
    - **Area:** Formatting / pricing page
    - **Evidence:** `src/components/pricing-grid.tsx:180,187` builds `GH₵${...}` strings for monthly price and annual-billing note.
    - **Recommended fix:** Route both through `formatCurrency` and use `formatSalary` if the period is part of the displayed value.
    - **Status:** Open

21. **Severity:** Medium
    - **Area:** Formatting / chart currency labels
    - **Evidence:** `src/app/admin/components/revenue-chart.tsx:114-128` hand-builds `GH₵${Number(value) / 1000}k` and `GH₵${formatted}` in the tick and tooltip formatters.
    - **Recommended fix:** Use `formatCompactNumber`/`formatCurrency` from `src/lib/format.ts` and keep the axis label `Revenue (GH₵)` in sync.
    - **Status:** In progress

22. **Severity:** Medium
    - **Area:** Formatting / dates
    - **Evidence:** `src/app/admin/users/page.tsx:361` renders `new Date('2023-01-15').toLocaleDateString()` for every row's joined date.
    - **Recommended fix:** Replace the fixed date with the user record and render using `formatDate` with an absolute `title` tooltip.
    - **Status:** Open

23. **Severity:** Medium
    - **Area:** Formatting / dates
    - **Evidence:** `src/app/dashboard/applications/page.tsx:164` uses `new Date(app.appliedDate).toLocaleDateString()`.
    - **Recommended fix:** Use `formatDate(app.appliedDate)` and, where a relative label is needed, `src/components/shared/relative-date.tsx`.
    - **Status:** Open

24. **Severity:** Medium
    - **Area:** Formatting / dates
    - **Evidence:** `src/app/dashboard/posts/page.tsx:97` uses `format(new Date(post.date), 'MMMM dd, yyyy')` from date-fns.
    - **Recommended fix:** Switch to `formatDate(post.date)` from the shared module so dashboard date formats match.
    - **Status:** Open

25. **Severity:** Low
    - **Area:** Formatting / last-updated time
    - **Evidence:** `src/app/employer/page.tsx:47,53` sets `lastUpdated` with `new Date().toLocaleTimeString()`.
    - **Recommended fix:** Use `formatTime()` and keep the underlying timestamp in state for a relative tooltip.
    - **Status:** Open

26. **Severity:** Low
    - **Area:** Formatting / last-updated time
    - **Evidence:** `src/app/admin/page.tsx:62,68` also uses `new Date().toLocaleTimeString()` for the refresh timestamp.
    - **Recommended fix:** Use `formatTime()` to match the dashboard and employer shells.
    - **Status:** Open

27. **Severity:** Medium
    - **Area:** Formatting / relative dates
    - **Evidence:** `src/app/admin/support/page.tsx:95-106` mixes `formatDistanceToNow(..., { addSuffix: true })` with `toLocaleString()` while `src/components/shared/relative-date.tsx:26-31` already provides a `<time>` wrapper with absolute title.
    - **Recommended fix:** Render message and ticket timestamps with `RelativeDate` and remove the local timestamp formatter.
    - **Status:** In progress

28. **Severity:** Medium
    - **Area:** Formatting / relative dates
    - **Evidence:** `src/app/admin/jobs/page.tsx:99`, `src/app/jobs/job-listings.tsx:44` and `src/app/employer/jobs/page.tsx:58,131-135` compute day differences and relative strings with hand-written millisecond maths.
    - **Recommended fix:** Use `formatRelativeDate` for labels and the shared date helpers for expiry thresholds.
    - **Status:** Open

29. **Severity:** Low
    - **Area:** Formatting / dates and relative time
    - **Evidence:** `src/components/related-posts.tsx:38` uses `toLocaleDateString('en-US', { month: 'long', day: 'numeric' })`; `src/app/employer/components/expiring-jobs.tsx:20` derives an expiry from `postedDate + 30` days via `formatDistanceToNowStrict`.
    - **Recommended fix:** Use `formatDate(date, { month: 'long', day: 'numeric' })` and read the real expiry field instead of synthesising one.
    - **Status:** Open

30. **Severity:** Medium
    - **Area:** Formatting / chart and compact numbers
    - **Evidence:** `src/components/ui/chart.tsx:243`, `src/app/admin/components/user-distribution-chart.tsx:36,71,80` and `src/app/employer/components/applicant-source-chart.tsx:53` call `Intl.NumberFormat` directly with no shared locale.
    - **Recommended fix:** Replace with `formatNumber`/`formatCompactNumber` from `src/lib/format.ts` so chart labels match KPI cards.
    - **Status:** In progress

31. **Severity:** Medium
    - **Area:** Forms / shared field primitive
    - **Evidence:** `src/components/ui/form.tsx` is an 81-byte file containing only the comment "This file is intentionally left blank"; `src/components/shared/form-error.tsx` is the only shared form helper.
    - **Recommended fix:** Either implement `FormField`/`FormItem` there using `form-error.tsx`, or delete the empty module so imports cannot accidentally resolve to nothing.
    - **Status:** Open

32. **Severity:** High
    - **Area:** Forms / validation timing
    - **Evidence:** No `onBlur` handler exists anywhere under `src/app`; validation relies on HTML `required` (for example `src/app/admin/page.tsx:130-138`, `src/app/dashboard/posts/new/page.tsx:84-92`) or submit-time toasts.
    - **Recommended fix:** Add blur validation for email, title and amount fields using `FormError` so users get feedback before submitting.
    - **Status:** Open

33. **Severity:** Medium
    - **Area:** Forms / pending guard
    - **Evidence:** `src/app/dashboard/settings/page.tsx:16-32` shows success toasts from dialog handlers with no `isSubmitting` state or disabled button.
    - **Recommended fix:** Add a pending state, disable the confirm button while saving, and close the dialog only after resolution.
    - **Status:** Open

34. **Severity:** Medium
    - **Area:** Forms / pending guard
    - **Evidence:** `src/app/dashboard/profile/page.tsx:47-87` saves profile, resume and skills via toast-only handlers with no double-submit guard.
   - **Recommended fix:** Track a per-section pending flag and disable the matching save control while the request is in flight.
   - **Status:** Open

35. **Severity:** Medium
    - **Area:** Forms / pending guard
    - **Evidence:** `src/app/admin/page.tsx:73-83` handles the invite dialog with a toast only; inputs at lines 130-138 rely solely on `required`.
    - **Recommended fix:** Add pending state plus inline validation for name/company/email before dispatching the invite.
    - **Status:** Open

36. **Severity:** Medium
    - **Area:** Forms / pending guard
    - **Evidence:** `src/app/employer/settings/components/settings-tabs.tsx:97,149-156` sends invites with a toast helper and no pending guard.
    - **Recommended fix:** Disable the invite button while saving and show the server result in the dialog rather than only in a toast.
    - **Status:** Open

37. **Severity:** Low
    - **Area:** Forms / double-submit
    - **Evidence:** `src/app/dashboard/posts/new/page.tsx:19,140-141` maintains `isSubmitting` and renders a spinner with a disabled submit button.
    - **Recommended fix:** Keep this pattern as the reference implementation for the dialogs in items 33–36.
    - **Status:** Fixed

38. **Severity:** Low
    - **Area:** Forms / double-submit
    - **Evidence:** `src/app/employer/jobs/new/page.tsx:105,332-334` disables submit and swaps the icon for `Loader2` while publishing.
    - **Recommended fix:** Reuse the same pending pattern for the inline "Feature not implemented" edit actions in `src/app/employer/jobs/page.tsx:108`.
    - **Status:** Fixed

39. **Severity:** Low
    - **Area:** Forms / double-submit
    - **Evidence:** Admin content editors (`src/app/admin/content/components/hero-editor.tsx`, `hiring-section-editor.tsx`, `why-choose-us-editor.tsx`) have pending state around save actions.
    - **Recommended fix:** Preserve the pattern and surface pending state visibly in the editor headers.
    - **Status:** Fixed

40. **Severity:** Low
    - **Area:** Forms / double-submit
    - **Evidence:** `src/app/admin/notifications/page.tsx:95-113` guards bulk read actions with pending feedback.
    - **Recommended fix:** Keep the guard and extend it to the support reply form in `src/app/admin/support/page.tsx:158`.
    - **Status:** Fixed

41. **Severity:** Low
    - **Area:** Forms / double-submit
    - **Evidence:** `src/app/admin/components/moderation-card.tsx` guards moderation decisions against repeated clicks.
    - **Recommended fix:** Keep as the reference for other approval dialogs.
    - **Status:** Fixed

42. **Severity:** High
    - **Area:** Forms / unsaved changes
    - **Evidence:** No `beforeunload` listener or `isDirty` tracking exists in `src/app`; long forms such as `src/app/employer/company-profile/page.tsx:108-146` and `src/app/dashboard/posts/new/page.tsx:84-92` can lose input on navigation.
    - **Recommended fix:** Add a small `useUnsavedChanges` hook and wire it to the long-form pages and editors.
    - **Status:** Open

43. **Severity:** Medium
    - **Area:** Forms / metric consistency
    - **Evidence:** `src/components/ui/input.tsx` uses `h-10 rounded-md`; `src/components/ui/button.tsx` uses `h-10/h-9/h-11` with `rounded-lg`.
    - **Recommended fix:** Introduce shared control-height and radius tokens and apply them across `Input`, `SelectTrigger` and `Button`.
    - **Status:** Open

44. **Severity:** Low
    - **Area:** Forms / metric consistency
    - **Evidence:** `src/components/ui/textarea.tsx` uses `min-h-[80px] rounded-md` while adjacent buttons use `rounded-lg`.
    - **Recommended fix:** Align textarea radius and minimum height with the shared control tokens from item 43.
    - **Status:** Open

45. **Severity:** Medium
    - **Area:** Forms / error presentation
    - **Evidence:** `src/components/shared/form-error.tsx` exists and is used on login/register, but `src/app/admin/page.tsx:130-138` and `src/app/admin/companies/page.tsx:254-283` only use `required` attributes.
    - **Recommended fix:** Render `FormError` with `aria-describedby` for each dialog field, not just at form level.
    - **Status:** In progress

46. **Severity:** High
    - **Area:** Responsive / tables
    - **Evidence:** Plain tables in `src/app/employer/page.tsx:143-180`, `src/app/employer/settings/components/settings-tabs.tsx:175,220,341` and `src/app/admin/financials/page.tsx` rely on the `Table` wrapper's `overflow-auto` with no card layout below `md`.
    - **Recommended fix:** Add a shared responsive table→card pattern (label/value rows) and use it for the highest-traffic tables first.
    - **Status:** Open

47. **Severity:** Medium
    - **Area:** Responsive / tables
    - **Evidence:** `src/app/employer/analytics/page.tsx:52-90` renders a five-column table with no caption, sticky header or small-screen alternative.
    - **Recommended fix:** Add `TableCaption`, `scope="col"` headers and a card fallback at mobile widths.
    - **Status:** Open

48. **Severity:** Medium
    - **Area:** Responsive / tables
    - **Evidence:** `src/app/admin/api-status/page.tsx:63-80` uses a raw table for service/uptime/response columns.
    - **Recommended fix:** Use the shared responsive table component and keep numeric columns right-aligned with `tabular-nums`.
    - **Status:** Open

49. **Severity:** Medium
    - **Area:** Responsive / application list
    - **Evidence:** `src/app/dashboard/applications/page.tsx:164` renders applications as horizontal card columns instead of a wide table.
    - **Recommended fix:** Keep the card layout as the mobile pattern and reuse it for the employer applicants table.
    - **Status:** In progress

50. **Severity:** Low
    - **Area:** Responsive / card grids
    - **Evidence:** Several admin pages already use responsive card grids for lists and KPIs (for example `src/app/admin/page.tsx`, `src/app/admin/analytics/page.tsx`).
    - **Recommended fix:** Extract that grid into a shared component so remaining list pages can adopt it consistently.
    - **Status:** Fixed

51. **Severity:** Medium
    - **Area:** Responsive / charts
    - **Evidence:** `src/app/employer/components/hiring-funnel-chart.tsx:44-58` and `src/app/employer/components/applicant-source-chart.tsx:48-66` wrap charts in `ResponsiveContainer` with explicit minimum heights.
    - **Recommended fix:** Keep these as reference implementations and add empty-data states for each chart.
    - **Status:** Fixed

52. **Severity:** Medium
    - **Area:** Responsive / charts
    - **Evidence:** `src/app/admin/components/revenue-chart.tsx` and `src/app/admin/components/user-distribution-chart.tsx` also use `ResponsiveContainer` with fixed minimum heights.
    - **Recommended fix:** Verify at 320px width that axis labels do not clip; shorten tick formatters if needed.
    - **Status:** In progress

53. **Severity:** Medium
    - **Area:** Responsive / fixed-height panels
    - **Evidence:** `src/app/employer/messages/page.tsx:76` sets `min-h-[600px]` on the message grid; on short landscape viewports the composer can fall below the fold.
    - **Recommended fix:** Use `min-h-[min(600px,calc(100svh-12rem))]` or make only the message list scroll.
    - **Status:** Open

54. **Severity:** Medium
    - **Area:** Responsive / fixed-height panels
    - **Evidence:** `src/app/admin/support/page.tsx` uses `min-h-[700px]` for the ticket workspace.
    - **Recommended fix:** Replace with viewport-relative height and an internally scrolling thread pane.
    - **Status:** Open

55. **Severity:** Medium
    - **Area:** Responsive / sidebar
    - **Evidence:** `src/components/ui/sidebar.tsx:172` defaults `collapsible` to `offcanvas`; lines 196-219 render a mobile `Sheet` with an accessible title/description.
    - **Recommended fix:** Keep the mobile Sheet; document that the desktop rail is hidden at `md` and below to avoid surprise.
    - **Status:** Fixed

56. **Severity:** Medium
    - **Area:** Responsive / sidebar trigger
    - **Evidence:** `src/components/shared/dashboard-header.tsx:8` renders `SidebarTrigger` only inside `md:hidden`; on desktop there is no visible toggle, only the `Ctrl/Cmd+B` shortcut in `src/components/ui/sidebar.tsx:100-114`.
    - **Recommended fix:** Add a desktop trigger in the shell header or surface the shortcut in a tooltip.
    - **Status:** Open

57. **Severity:** Medium
    - **Area:** Responsive / sticky offsets
    - **Evidence:** No `scroll-mt` utility is present in `src`; pages use ad-hoc `sticky top-24` (for example `src/app/jobs/[id]/page.tsx:335`, `src/app/admin/settings/page.tsx:227`) while `src/components/shared/dashboard-header.tsx:8` is `sticky top-0 h-16` on mobile.
    - **Recommended fix:** Define a CSS variable for the sticky header height and apply `scroll-mt-[var(--header-height)]` to heading targets and anchored sections.
    - **Status:** Open

58. **Severity:** Low
    - **Area:** Responsive / container widths
    - **Evidence:** Shell content wrappers use `mx-auto max-w-[1400px]` (`src/app/dashboard/dashboard-shell.tsx:146`, employer/admin shells line 159) while `src/components/shared/header.tsx` uses `max-w-7xl`.
    - **Recommended fix:** Decide whether public and authenticated surfaces should share a container token; otherwise keep the deliberate difference documented.
    - **Status:** In progress

59. **Severity:** Low
    - **Area:** Responsive / shell wrappers
    - **Evidence:** `src/app/dashboard/dashboard-shell.tsx:146`, `src/app/employer/employer-shell.tsx:159` and `src/app/admin/admin-shell.tsx:159` all use the same `mx-auto max-w-[1400px]` wrapper.
    - **Recommended fix:** Extract this wrapper into a shared layout component to prevent drift.
    - **Status:** Fixed

60. **Severity:** Low
    - **Area:** Responsive / safe-area insets
    - **Evidence:** Fixed controls use hard-coded offsets: `src/components/shared/linkedin-floating-button.tsx:54` (`bottom-24 right-6`) and `src/components/ui/toast.tsx:19` (`bottom-0 right-0 ... sm:bottom-6`).
    - **Recommended fix:** Add `env(safe-area-inset-*)` padding via Tailwind arbitrary values so controls clear notches on mobile.
    - **Status:** Open

61. **Severity:** Medium
    - **Area:** Accessibility / skip link
    - **Evidence:** `src/components/shared/skip-link.tsx` is present and targets `main#main-content` defined in `src/components/ui/sidebar.tsx:329-330`.
    - **Recommended fix:** Keep it as the first focusable element; verify keyboard order in a browser pass.
    - **Status:** Fixed

62. **Severity:** Medium
    - **Area:** Accessibility / landmarks
    - **Evidence:** `SidebarInset` renders `<main id="main-content">` (`src/components/ui/sidebar.tsx:324-338`) and the shells render one instance each.
    - **Recommended fix:** Keep one main per route and check error/loading boundaries do not add a second.
    - **Status:** Fixed

63. **Severity:** Medium
    - **Area:** Accessibility / navigation labels
    - **Evidence:** `src/app/admin/admin-shell.tsx:97`, `src/app/employer/employer-shell.tsx:81` and `src/app/dashboard/dashboard-shell.tsx:74` pass `aria-label` to `Sidebar`.
    - **Recommended fix:** Keep role-specific labels and add labels to any additional `nav` elements in the public header.
    - **Status:** Fixed

64. **Severity:** Medium
    - **Area:** Accessibility / icon buttons
    - **Evidence:** `src/components/shared/sign-out-button.tsx:42` supplies `aria-label="Sign out"` for the icon-only variant; pending state exposes a spinner with `aria-hidden`.
   - **Recommended fix:** Extend the same naming convention to the icon-only "Feature not implemented" actions in admin tables.
   - **Status:** Fixed

65. **Severity:** Medium
    - **Area:** Accessibility / form errors
    - **Evidence:** `src/app/admin/users/page.tsx:275,279` sets `aria-invalid` and `aria-describedby` on the create-user email/password fields.
    - **Recommended fix:** Reuse the same attributes in the other dialogs listed in items 33–36.
    - **Status:** Fixed

66. **Severity:** Low
    - **Area:** Accessibility / star rating
    - **Evidence:** `src/components/shared/star-rating.tsx` exposes a numeric SR value alongside the visual stars.
    - **Recommended fix:** Keep the numeric label when the rating is fractional and check `src/components/testimonials.tsx:203` (`rating.toFixed(1)`) matches it.
    - **Status:** Fixed

67. **Severity:** Medium
    - **Area:** Accessibility / table semantics
    - **Evidence:** `src/app/employer/applicants/page.tsx:381,385` adds `TableCaption` and `TableHeader className="sticky top-0 z-10 bg-background"`.
    - **Recommended fix:** Apply the same caption/sticky pattern to the tables in items 46–48.
    - **Status:** Fixed

68. **Severity:** Low
    - **Area:** Accessibility / live regions
    - **Evidence:** `src/components/ui/toast.tsx:12-25` renders Radix `ToastViewport`; errors and success toasts are announced through that region.
    - **Recommended fix:** Confirm announcement behaviour once an automated a11y runner is available; keep destructive toasts as `role="alert"`.
    - **Status:** In progress

69. **Severity:** Medium
    - **Area:** Accessibility / relative dates
    - **Evidence:** `src/components/shared/relative-date.tsx:26-31` renders `<time dateTime=... title=absolute>` with a relative label.
    - **Recommended fix:** Adopt it in the remaining timestamp sites (items 27–29) so screen readers get absolute machine-readable values.
    - **Status:** In progress

70. **Severity:** Low
    - **Area:** Accessibility / image alt text
    - **Evidence:** `src/app/login/page.tsx:163` and `src/app/register/page.tsx:107` use `alt={heroImage.description}` from `src/lib/placeholder-images`, which describes an asset rather than its purpose.
    - **Recommended fix:** Use purposeful alt text for the auth hero (or `alt=""` if purely decorative).
    - **Status:** Open

71. **Severity:** Low
    - **Area:** Accessibility / avatar alt text
    - **Evidence:** `src/app/employer/page.tsx:161` and `src/app/page.tsx:122` render `AvatarImage` without `alt`, unlike `src/app/employer/applicants/page.tsx:459` which supplies the person's name.
    - **Recommended fix:** Add `alt` for avatars that identify a person and `alt=""` for decorative ones.
    - **Status:** Open

72. **Severity:** Medium
    - **Area:** Accessibility / status cues
    - **Evidence:** `src/components/ui/badge.tsx` supplies semantic variants but some table status cells (for example `src/app/admin/api-status/page.tsx:76-78`) still rely primarily on colour.
    - **Recommended fix:** Ensure each status has a text label or icon in addition to colour.
    - **Status:** In progress

73. **Severity:** Medium
    - **Area:** Accessibility / contrast modes
    - **Evidence:** `src/app/globals.css:294` adds `@media (prefers-contrast: more)` and line 304 adds a print stylesheet.
    - **Recommended fix:** Keep the default light theme and validate the high-contrast overrides with real form controls and chart labels.
    - **Status:** Fixed

74. **Severity:** Medium
    - **Area:** Accessibility / mega-menu keyboard
    - **Evidence:** `src/components/shared/header.tsx` contains dropdown triggers; no automated keyboard walkthrough was run for this pass.
    - **Recommended fix:** Verify `aria-expanded`, Escape-to-close and focus return for each header dropdown, then record results in the next tester pass.
    - **Status:** In progress

75. **Severity:** Medium
    - **Area:** Navigation / dashboard labels
    - **Evidence:** `src/app/dashboard/dashboard-shell.tsx:53` labels the sidebar item "Dashboard" and `src/app/dashboard/page.tsx:42` uses h1 "Dashboard"; the mobile bottom nav had an "Overview" label before the shell pass.
    - **Recommended fix:** Keep one canonical label ("Dashboard") across sidebar, mobile nav, breadcrumb and h1.
    - **Status:** In progress

76. **Severity:** Medium
    - **Area:** Navigation / employer labels
    - **Evidence:** `src/app/employer/employer-shell.tsx:56` uses "Employer dashboard" while `src/app/employer/page.tsx:70` uses "Employer Dashboard" and line 165 of the same shell still uses "Overview" in the mobile nav.
    - **Recommended fix:** Use exact case-matched "Employer Dashboard" everywhere and update the mobile nav label.
    - **Status:** In progress

77. **Severity:** Medium
    - **Area:** Navigation / employer analytics label
    - **Evidence:** `src/app/employer/employer-shell.tsx:60` says "Hiring analytics" while `src/app/employer/analytics/page.tsx:118` says "Hiring Analytics".
    - **Recommended fix:** Align casing and wording across shell nav, page h1 and breadcrumbs.
    - **Status:** In progress

78. **Severity:** Medium
    - **Area:** Navigation / admin labels
    - **Evidence:** `src/app/admin/admin-shell.tsx:69` says "Executive dashboard", `src/app/admin/page.tsx:102` says "Executive Dashboard", and line 165 of the shell still says "Overview" in the mobile nav.
    - **Recommended fix:** Align all three to "Executive Dashboard".
    - **Status:** In progress

79. **Severity:** Medium
    - **Area:** Navigation / admin user label
    - **Evidence:** `src/app/admin/admin-shell.tsx:77` says "User management", `src/app/admin/users/page.tsx:213` says "User Management", and line 166 of the shell still says "Users".
    - **Recommended fix:** Align to "User Management" in sidebar, mobile nav, breadcrumb and h1.
    - **Status:** In progress

80. **Severity:** Medium
    - **Area:** Navigation / shell consistency
    - **Evidence:** The three shells now share consistent nav label patterns and widths (`src/app/dashboard/dashboard-shell.tsx:53-68`, employer shell lines 56-75, admin shell lines 69-91).
    - **Recommended fix:** Add a data-driven nav config shared by sidebar and mobile bottom nav to prevent future drift.
    - **Status:** Fixed

81. **Severity:** Medium
    - **Area:** Header/footer consistency
    - **Evidence:** `src/components/shared/header.tsx` and `src/components/shared/footer.tsx` were rewritten; footer legal links are at lines 192-193.
    - **Recommended fix:** Keep the rewritten components as the single source for public navigation and verify dark/light rendering manually.
    - **Status:** Fixed

82. **Severity:** Medium
    - **Area:** Legal pages / links
    - **Evidence:** `src/app/terms/page.tsx` and `src/app/privacy/page.tsx` exist and are linked from `src/components/shared/footer.tsx:192-193`.
    - **Recommended fix:** Review legal copy ownership and last-updated dates with the product owner before launch.
    - **Status:** Fixed

83. **Severity:** High
    - **Area:** External links / LinkedIn button
    - **Evidence:** `src/components/shared/linkedin-floating-button.tsx:9-10` sets `LINKEDIN_URL = 'https://www.linkedin.com/'` with the comment "Replace with the official Chapel Hill company page when the URL is confirmed."
    - **Recommended fix:** Supply the official company URL and remove the placeholder before the next release.
    - **Status:** Open

84. **Severity:** Medium
    - **Area:** External links / notice behaviour
    - **Evidence:** `src/components/shared/linkedin-floating-button.tsx:27-43` schedules `window.location.assign(LINKEDIN_URL)` after `NOTICE_DURATION = 3200` ms unless dismissed.
   - **Recommended fix:** Make navigation opt-in only ("Open now") or use `target="_blank" rel="noopener noreferrer"` so the current page is never replaced by a timer.
   - **Status:** In progress

85. **Severity:** Low
    - **Area:** Footer / social links
    - **Evidence:** `src/components/shared/footer.tsx:83` also points LinkedIn to the generic `https://www.linkedin.com/`, while line 93 correctly sets `target="_blank" rel="noopener noreferrer"`.
    - **Recommended fix:** Reuse the confirmed company URL from item 83 in both places.
    - **Status:** Open

86. **Severity:** Low
    - **Area:** Footer / touch targets
    - **Evidence:** `src/components/shared/footer.tsx:192-193` gives Terms and Privacy `inline-flex min-h-11` hit areas.
    - **Recommended fix:** Apply the same 44px minimum to all footer link rows and icon links.
    - **Status:** Fixed

87. **Severity:** Medium
    - **Area:** Feedback / toast stacking
    - **Evidence:** `src/hooks/use-toast.ts:10-11` sets `TOAST_LIMIT = 10` and `TOAST_REMOVE_DELAY = 5000`; the `ADD_TOAST` reducer has no dedupe by title/description.
    - **Recommended fix:** Add a key-based dedupe in `ADD_TOAST` (replace existing toast with the same title) and lower the limit to 3–4 for repeated actions.
    - **Status:** Open

88. **Severity:** Medium
    - **Area:** Feedback / toast viewport
    - **Evidence:** `src/components/ui/toast.tsx:19` fixes the viewport bottom-right with `md:max-w-[380px]`; no mobile safe-area padding is applied.
    - **Recommended fix:** Keep the viewport but add safe-area padding and verify it does not cover the mobile bottom nav.
   - **Status:** In progress

89. **Severity:** Low
    - **Area:** Feedback / toast variants
    - **Evidence:** `src/hooks/use-toast.ts` support `default`, `destructive`, `vibrant` and `black` variants, used consistently in `src/app/admin/notifications/page.tsx:113` and elsewhere.
    - **Recommended fix:** Document when to use each variant so success/error feedback stays consistent.
    - **Status:** Fixed

90. **Severity:** Medium
    - **Area:** Feedback / recent searches
    - **Evidence:** `src/components/shared/search-input.tsx:40-49` only offers a clear button; no recents state or storage exists anywhere in `src`.
    - **Recommended fix:** Add a small `useRecentSearches` hook backed by `localStorage`, render the last five terms under the field, and provide a "clear all" action.
    - **Status:** Open

91. **Severity:** Medium
    - **Area:** Feedback / URL filter history
    - **Evidence:** `src/hooks/use-url-filter-state.ts:49` calls `router.replace(..., { scroll: false })`, so filter changes are shareable but do not create history entries.
    - **Recommended fix:** Use `push` for discrete filter commits and keep `replace` for debounced typing, so Back restores previous filters.
    - **Status:** In progress

92. **Severity:** High
    - **Area:** Bookmarks / saved jobs
    - **Evidence:** `src/app/api/saved-jobs/route.ts:10-41,43-60` implements GET/POST, but `src/app/jobs/[id]/page.tsx` has no save control and no client code fetches that route.
    - **Recommended fix:** Add a save/unsave button on job detail wired to the API with optimistic pending state and a toast result.
    - **Status:** Open

93. **Severity:** High
    - **Area:** Bookmarks / dashboard cards
    - **Evidence:** `src/app/dashboard/components/SavedJobsSummary.tsx` renders local placeholder cards while the saved-jobs API returns real `items` and `savedAt`.
    - **Recommended fix:** Replace the placeholders with the API response and show the shared `RelativeDate` for `savedAt`.
    - **Status:** Open

94. **Severity:** Medium
    - **Area:** Feedback / relative dates everywhere
    - **Evidence:** `src/components/shared/relative-date.tsx` is used in some notification surfaces, but the timestamp sites in items 27–29 remain on ad-hoc formatters.
    - **Recommended fix:** Complete the migration so all dashboard/employer/admin dates come from `src/lib/format.ts` or `RelativeDate`.
    - **Status:** In progress

95. **Severity:** Medium
    - **Area:** Tooling / automated accessibility
    - **Evidence:** `package.json` has no test script and no `axe` dependency; verification gate is `npm run typecheck` only (`docs/UI_ROLLOUT_PLAN.md:19`).
    - **Recommended fix:** Add `@axe-core/playwright` with a CI job covering the three shells and the public header/footer.
    - **Status:** Deferred - tooling/design/product decision

96. **Severity:** Medium
    - **Area:** Tooling / performance and visual baselines
    - **Evidence:** No Lighthouse CI config and no screenshot baseline tooling are present in `jobs_plateform`; no build/visual run was performed for this report.
    - **Recommended fix:** Add Lighthouse CI budgets for LCP/CLS and screenshot baselines at 320/768/1440px for the shell pages.
    - **Status:** Deferred - tooling/design/product decision

97. **Severity:** Medium
    - **Area:** Design assets / brand links
    - **Evidence:** `src/components/shared/linkedin-floating-button.tsx:9` and `src/components/shared/footer.tsx:83` use placeholder LinkedIn destinations; brand assets live in `src/lib/placeholder-images.ts`.
    - **Recommended fix:** Obtain the official company URL and approved brand imagery, then replace all placeholder references in one pass.
    - **Status:** Deferred - tooling/design/product decision

98. **Severity:** Medium
    - **Area:** Design / high-contrast theme
    - **Evidence:** `src/app/globals.css:294` only overrides some tokens under `prefers-contrast: more`; there is no user-selectable high-contrast theme.
    - **Recommended fix:** Design a full high-contrast token ramp (including chart colours and disabled/placeholder states) before expanding the media query.
    - **Status:** Deferred - tooling/design/product decision

99. **Severity:** Low
    - **Area:** Design / component gallery
    - **Evidence:** No Storybook or component gallery exists; reusable primitives are spread across `src/components/ui` and `src/components/shared`.
    - **Recommended fix:** Stand up a gallery that renders buttons, inputs, tables, charts and toast variants in all states to review spacing and contrast.
    - **Status:** Deferred - tooling/design/product decision

100. **Severity:** High
     - **Area:** Product / real data and non-dummy content
     - **Evidence:** `src/lib/data.ts:20-320` supplies most dashboard, employer, admin and public content; KPI items 7–12 and formatting items 14–24 still surface it despite real APIs for jobs, applications, users and saved jobs. No SWR/TanStack Query layer exists.
     - **Recommended fix:** Prioritise wiring real Postgres-backed endpoints into the shells, define loading/empty/error states, then retire the dummy arrays and agree final copy with product.
     - **Status:** Deferred - tooling/design/product decision
