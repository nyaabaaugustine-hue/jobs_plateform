# Dashboard UI rollout plan

Follow-up plan to `docs/UI_IMPROVEMENTS_200.md`. Work is delivered in small, independently verifiable batches. Security-question items are **out of scope** for every batch.

## Status

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Layout & navigation: role switcher, breadcrumbs, mobile bottom nav, theme toggle | ✅ Done |
| 2 | KPI cards: favourites, CSV export, refresh + last-updated timestamps | ✅ Done |
| 3 | Tables/lists: sorting, real-time filtering, column visibility, pagination, filter-aware CSV export, debounced search, no-results reset | ✅ Done |
| 4 | Charts & forms: axis labels/units, empty states, SR summaries, password strength/show-hide, autocomplete, pending spinners | ✅ Done |
| 5 | Notifications: persisted preferences, filters, unread state, relative dates with absolute title, aria-live | ✅ Done |
| 6 | Accessibility: skip link, landmarks, icon labels, form error ARIA, star-rating SR value, table caption/sticky header | ✅ Done |
| 7 | Job board: URL-driven filters, sort/view, pagination, filter chips, back-to-results, breadcrumbs | ✅ Done |
| 8 | Bulk actions & moderation: selection bar, confirmations, keyboard undo, widget errors, semantic badges | ✅ Done |
| 9 | Route states & performance: loading/error boundaries, loader-flash/CLS fixes, deferred widgets, marquee pause, theme sync, elevation scale | ✅ Done |

Verification gate after every batch: `npm run typecheck` (ESLint is not configured in this repo, so `next lint` prompts interactively and cannot be used as a gate).

---

## Batch 6 — Accessibility + table finishing (recommended next)

Checklist items: 61, 62, 67, 68, 70, 73, 74, 75, 76, 79, 112, 116, 171.

Goals
- Skip-to-content link as the first focusable element; one `main` per page and labelled `nav` landmarks.
- Icon-only buttons get `aria-label`; add tooltips to icon-only admin actions.
- Form errors use `aria-invalid` + `aria-describedby` pointing at the message.
- Star rating exposes its numeric value to screen readers.
- Touch targets ≥ 44×44 on filter chips and footer links.
- Finish table semantics: `<caption>` for sortable tables, sticky header on the applicants table.
- Status chips get a non-colour cue (icon or text) so they are colour-blind-safe.
- Correct heading order inside dashboard shells and cards.

Deliverables (exact targets)
- New: `src/components/shared/skip-link.tsx`; extend `src/components/shared/data-table-controls.tsx` with a `<TableCaption>` slot and sticky-header option.
- Landmarks/header: `src/components/shared/header.tsx` (add `aria-expanded` to nav dropdown triggers, label `<nav>`), `src/components/shared/footer.tsx`, `src/components/ui/sidebar.tsx` (label the sidebar `<nav>`), `src/components/shared/breadcrumbs.tsx`, `src/components/shared/mobile-bottom-nav.tsx`.
- Icon-only buttons missing names: `src/app/dashboard/dashboard-shell.tsx` (logout), `src/app/admin/admin-shell.tsx` (logout), `src/app/employer/employer-shell.tsx` (logout), `src/app/dashboard/profile/page.tsx`, `src/app/employer/settings/components/settings-tabs.tsx`, `src/app/admin/content/components/hiring-section-editor.tsx`, `src/app/employer/jobs/new/page.tsx`, `src/app/dashboard/posts/new/page.tsx`, `src/components/shared/social-share-buttons.tsx`, `src/components/shared/scroll-to-top-button.tsx`, `src/components/shared/ad-panel.tsx`.
- Star rating: `src/components/shared/star-rating.tsx` (add role/label/numeric text).
- Form errors: `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/app/admin/users/page.tsx` (create dialog), `src/app/jobs/[id]/page.tsx` (cover-letter dialog); `src/components/ui/form.tsx` is currently blank, so use a lightweight local helper rather than react-hook-form.
- Tables: `src/app/employer/applicants/page.tsx` (caption + sticky header), `src/components/ui/table.tsx`; audit plain tables in `src/app/employer/settings/components/settings-tabs.tsx`, `src/app/admin/financials/page.tsx`, `src/app/employer/analytics/page.tsx`, `src/app/employer/page.tsx`.
- Touch targets/status cues: filter chips and footer links in the shared shell components; consolidate badge styles from `src/components/ui/badge.tsx`.
- Mark items 61–79 and 171 complete/partially complete in `docs/UI_IMPROVEMENTS_200.md`.

Acceptance
- Keyboard-only pass from page top to main content on dashboard/employer/admin shells.
- Every sortable table has an accessible caption and working `aria-sort`.
- `npm run typecheck` passes.

## Batch 7 — Job board navigation & discovery

Checklist items: 51, 85, 113, 131, 132, 155, 164.

Goals
- Job list: result count, sort control, list/grid toggle, and pagination with page size/total/jump (reuse `TablePagination` from batch 3).
- Search/filter state stored in the URL so results are shareable and back/forward works.
- "Back to results" on job detail restores the previous filters.
- Removable filter chips + "reset all" on the job board.
- Breadcrumbs on inner pages (job detail, company, blog post).
- Standard empty-state copy with a reset action on the job board (finish item 51).

Deliverables (exact targets)
- New: `src/hooks/use-url-filter-state.ts`, `src/components/shared/filter-chips.tsx`; reuse `TablePagination` from `src/components/shared/data-table-controls.tsx` plus `NoResults` from `src/components/shared/no-results.tsx`.
- Job board is a server component with a hard-coded `.limit(60)`: `src/app/jobs/page.tsx` — move filtering/paging into the query or a client wrapper and remove the cap-driven truncation.
- Client list/filters: `src/app/jobs/job-listings.tsx` (currently holds `initialJobs` with a fake 800 ms skeleton and no filter logic), `src/components/job-filters.tsx` (presentational/uncontrolled; rendered twice for desktop aside and mobile Sheet — needs shared controlled state).
- Detail/back-to-results: `src/app/jobs/[id]/page.tsx`, `src/app/api/jobs/[id]/route.ts`, `src/app/api/jobs/route.ts`.
- Breadcrumbs: extend `src/components/shared/breadcrumbs.tsx` and use it in `src/app/jobs/[id]/page.tsx`, `src/app/companies/[id]/page.tsx`, `src/app/blog/[slug]/page.tsx`.
- Related search UIs to align: `src/app/companies/page.tsx`, `src/app/blog/page.tsx`, `src/components/hero-search-form.tsx`, `src/components/featured-jobs.tsx`.

Acceptance
- Copying a filtered job-board URL into a new tab reproduces the same results.
- Browser back/forward restores filters; "Back to results" returns to the same filtered list.
- `npm run typecheck` passes.

## Batch 8 — Bulk actions & moderation

Checklist items: 28, 32, 104, 108, 160, 172, 173, 176.

Goals
- Bulk selection pattern with row checkboxes, selected count, clear affordance and bulk actions; apply to applicants/admin lists.
- Moderation queue: keyboard approve/reject with undo.
- Confirmation dialogs for every destructive action.
- Widget-level error states so a failed widget does not blank a dashboard.
- Consolidate badge styles into semantic success/warning/danger/urgent variants with non-colour cues.
- Use `EmptyState` consistently instead of bespoke empty copy.

Deliverables (exact targets)
- New: `src/components/shared/bulk-selection-bar.tsx`, `src/components/shared/confirm-dialog.tsx`, `src/components/shared/widget-error.tsx`. No bulk pattern exists today; `src/components/ui/checkbox.tsx` is the Radix primitive to build on.
- Moderation: `src/app/admin/moderation/page.tsx` (4 tabs of button-only queues, single-job `ModerationCard`), `src/app/admin/components/moderation-card.tsx` (approve/reject + AI moderation), `src/app/admin/components/moderation-center.tsx`, `src/ai/flows/admin-job-moderation.ts`, `src/lib/actions.ts`; data currently comes from `DUMMY_JOBS` in `src/lib/data.ts`.
- Bulk-capable lists: `src/app/employer/applicants/page.tsx`, `src/app/admin/jobs/page.tsx`, `src/app/admin/users/page.tsx`, `src/app/admin/companies/page.tsx`, `src/app/admin/blog/page.tsx`.
- Confirmation dialogs for destructive actions in those pages plus `src/app/dashboard/posts/page.tsx`.
- Widget error states: `src/app/dashboard/components/*`, `src/app/admin/components/*`, `src/app/employer/components/*`.
- Reusable precedents to mirror: `src/app/admin/notifications/page.tsx` (`readIds` + "Mark all read" over filtered set), `src/app/browse-candidates/page.tsx` (selection + invite).

Acceptance
- Select-all/single-select/clear work with keyboard and show an accurate count.
- Destructive actions always ask for confirmation; moderation actions can be undone.
- `npm run typecheck` passes.

## Batch 9 — Route states, performance & polish

Checklist items: 12, 13, 103, 158, 176, 183, 184, 189–196, 198.

Goals
- Route-level `loading.tsx` skeletons and `error.tsx` per route group (admin, employer, dashboard) using layout-matching skeletons rather than the global loader.
- Prevent global-loader flash on fast navigations; reserve space for the live activity bar to stop CLS.
- Defer ad/chat/WhatsApp widgets until first interaction; pause marquee on hover/focus and with reduced motion.
- Widget-level error states; skeleton loaders for job cards, tables and dashboard widgets.
- Theme flash/tab sync checks; elevation/shadow scale; font subsetting and `display: swap` checks.

Deliverables (exact targets)
- New `loading.tsx` and `error.tsx` beside the route groups that own the shells: `src/app/dashboard/`, `src/app/employer/`, `src/app/admin/`; add `src/app/global-error.tsx`. Only `src/app/error.tsx` and `src/app/not-found.tsx` exist today.
- Layout-matching skeletons: reuse the inline skeletons in `src/app/employer/settings/components/settings-loader.tsx`, `src/app/checkout/_components/checkout-form.tsx`, `src/app/admin/jobs/page.tsx`, `src/app/employer/jobs/page.tsx`, `src/app/admin/page.tsx`, `src/app/employer/page.tsx`.
- Loader flash: `src/components/global-loader/index.tsx`, `src/context/loading-provider.tsx`, `src/components/global-loader/loading-manager.tsx`, `src/app/providers.tsx` (mount point), `src/components/shared/main-layout-wrapper.tsx` (header/footer hidden until `mounted`; `AnimatePresence` fade).
- CLS/motion: `src/components/shared/live-activity-bar.tsx`, `src/components/shared/conditional-live-activity-bar.tsx`, `src/components/shared/ad-panel.tsx`, `src/components/shared/ad-slider.tsx`, `src/components/ai-support-widget.tsx`, WhatsApp widget, `src/app/globals.css` (reduced motion, shadow scale, font swap).
- Deferred widgets: `src/app/providers.tsx` `DynamicWidgetsWrapper` and `src/components/shared/client-widgets.tsx`.

Acceptance
- No full-screen loader flash on fast client navigations.
- Each route group has a matching error boundary with a retry action.
- `npm run typecheck` passes.

---

## Deferred / separate tracks

These need product decisions or tooling and are not part of the above batches:
- Real Postgres-backed KPIs (169), contact/newsletter persistence (146–147), apply-flow and profile data work (166–167, 179).
- Multi-role database support beyond the admin role switcher.
- High-contrast theme, theme-aware logo, screenshot regressions, axe/contrast CI gate (17–20, 27, 18).
- Component gallery / token reference page (19, 60, 120).
- Quarterly design audit and PR design checklist (199–200).
