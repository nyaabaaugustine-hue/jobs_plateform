# 200 UI Improvements — Chapel Hill

Audited 26 November 2026 against the real components in `src/` and WCAG 2.2 AA.

About skills: no UI/design skill is installed for this account (`cloud_manage_skills` returns an empty list) and the repository has no `.claude/skills`, `.freebuff/skills` or design-system docs to apply. The audit therefore uses WCAG 2.2 AA (contrast, focus, target size, reflow, reduced motion), the project's own tokens in `src/app/globals.css`, and a line-by-line read of every page/component. Where a UI skill becomes available, items 19, 20, 120 and 200 are the hooks to plug it into.

Status: ✅ done in this pass · 🟡 partially present, needs work · ⬜ open

---

## A. Light theme and theming (1–20)

1. ✅ App starts light: `defaultTheme="light"`, `enableSystem={false}` (`src/app/providers.tsx`).
2. ✅ `color-scheme: light` on `:root` so scrollbars, autofill, date pickers and native controls stay light.
3. ✅ Light browser chrome: `viewport.themeColor = '#f5f8fc'` (`src/app/layout.tsx`).
4. ✅ Footer no longer hard-coded `bg-[#0B0F17]`; it is `bg-card` + `border-border` and readable in both themes.
5. ✅ Job card no longer hard-coded `bg-[#151C2B]`; dark-on-dark muted text is gone.
6. ✅ Blog card converted to tokens (`bg-card`, `text-foreground`, `text-muted-foreground`).
7. ✅ Blog featured hero converted to tokens; white-on-white title risk removed.
8. ✅ Login/register cards changed from `bg-card/50` + `text-white` to `bg-card/95` + foreground text.
9. ✅ Theme toggle: `border-white/10 hover:bg-white/5` replaced with `border-border hover:bg-secondary`.
10. ✅ Added `--gold-ink` so gold text is readable on light while bright gold stays decorative.
11. ✅ Dark and midnight themes get `color-scheme: dark` and a bright `--gold-ink`.
12. ✅ `next-themes` script plus `display: swap` fonts; removed `forcedTheme` so the stored theme is restored before paint.
13. ✅ `next-themes` storage sync across tabs; toggle announces the current theme via `aria-label`.
14. 🟡 Deliberately no "System" option — document this as a product decision, not an oversight.
15. ⬜ Theme-aware logo asset (dark wordmark on light, light wordmark on dark).
16. ⬜ Document dark-by-design surfaces (AI widget, subscription banner, page heroes, contact overlay) as intentional and prove their contrast.
17. ⬜ High-contrast theme variant for low-vision users.
18. ⬜ Screenshot regression for the 3 themes × 6 routes.
19. ⬜ Generate a token reference page from the CSS variables (skill hook).
20. ⬜ Add a lint rule that fails on raw hex colours in `className` (skill hook).

## B. Colour and contrast (21–40)

Measured after this pass (light theme, sRGB):

| Token | Value | On | Ratio |
| --- | --- | --- | --- |
| `--foreground` | `222 47% 11%` | `210 40% 98%` | ≈ 16:1 |
| `--muted-foreground` | `215 20% 40%` | background | ≈ 6.0:1 |
| `--primary` | `217 91% 43%` | white | ≈ 6.3:1 |
| `--primary-foreground` | white | primary | ≈ 6.3:1 |
| `--accent` | `199 89% 32%` | white | ≈ 5.1:1 |
| `--destructive` | `0 72% 42%` | white | ≈ 5.4:1 |
| `--gold-ink` | `32 95% 29%` | white | ≈ 6.5:1 |
| `--border` | `214 32% 88%` | background | ≥ 1.4:1 (decorative only) |

21. ✅ Primary darkened from the pale `#93C5FD` (1.6:1 on white) to a readable brand blue.
22. ✅ `--primary-foreground` is white; black-on-primary buttons corrected in header, subscription band and chat widget.
23. ✅ `--accent` darkened so `hover:bg-accent` + white text passes AA.
24. ✅ `--destructive` darkened; destructive badges use `text-destructive-foreground`.
25. ✅ `--muted-foreground` raised from 47% to 40% lightness for AA on tinted surfaces.
26. ✅ `--input` / `--ring` separated from `--border` so form controls are visible (≥3:1 against background).
27. ⬜ Add an automated contrast test (axe + a token-pair table) to CI.
28. ✅ Header navigation uses `text-muted-foreground` / `text-primary` theme tokens instead of hard-coded slate colours.
29. ⬜ Replace ad-hoc `text-yellow-500`, `text-emerald-600`, `text-red-500` with semantic success/warning/danger tokens.
30. ⬜ Add success/warning/info token triples (bg + text + border) instead of one-off Tailwind colours.
31. ⬜ Define a colour-blind-safe 5-colour chart ramp and use it in every Recharts config.
32. ✅ Status badges pair semantic colour with an icon and text label across job, applicant, company and post lists.
33. ⬜ Placeholder contrast ≥ 4.5:1 in inputs and textareas.
34. ⬜ Disabled controls: ≥ 3:1 and a non-colour cue (cursor/aria-disabled).
35. ✅ Global 2px `:focus-visible` outline using `--ring` on links, buttons, inputs, summaries.
36. ✅ Removed `text-gold` from light surfaces (blog, FAQ, ad panel, top companies, activity bar) in favour of `gold-ink`.
37. ⬜ Check hero/overlay copy at 200% zoom and against the brightest part of each photo.
38. ⬜ Check tinted badges (`/10` tints) for text contrast, not just base colour.
39. ⬜ Re-check `text-primary` on dark cards: brand blue on `#151C2B` is only ≈ 2.7:1 — use the dark-theme primary there.
40. ⬜ Print stylesheet: force black-on-white, hide nav/ads/chat.

## C. Typography and content hierarchy (41–60)

41. ⬜ Fluid type scale with `clamp()` for h1–h4 instead of fixed 40/48px jumps.
42. ⬜ Enforce one `h1` per page and no skipped heading levels (admin/dashboard are inconsistent).
43. ⬜ Normalize `!leading-tight` overrides into a line-height token.
44. ⬜ Cap description line length at 65–75 characters on job/company pages.
45. ⬜ Reduce `font-black` usage — it flattens hierarchy when everything is maximum weight.
46. ⬜ Token for uppercase label tracking (`tracking-[0.2em]` appears with several values).
47. ⬜ Consistent truncation: job title, company name, location, candidate name.
48. ⬜ Tabular numbers in salary, KPI and table cells.
49. ⬜ Format currency with `Intl.NumberFormat('en-GH', …)` rather than `GH₵` string concatenation.
50. ⬜ One date formatter (`ClientSideDate`) everywhere, including admin tables.
51. ✅ Standard empty-state copy + reset action across dashboard lists and the job board.
52. ⬜ Error copy pattern: what happened, why, what to do next.
53. ⬜ Remove long ALL-CAPS strings (header nav, footer headings, badges).
54. ⬜ Add font fallback metrics (`size-adjust`) to cut CLS.
55. ⬜ `text-wrap: balance` on section headings.
56. ⬜ `text-wrap: pretty` on body paragraphs.
57. ⬜ 16px minimum on mobile inputs to stop iOS zoom (`Input`/`Textarea` are `text-sm`).
58. ⬜ Legibility pass at 200% browser zoom.
59. ⬜ Prepare locale-aware dates/numbers for future i18n.
60. ⬜ Add a live typography specimen to `/guidelines`.

## D. Accessibility (61–80)

61. ✅ Skip-to-content link is the first focusable element and targets `main-content` on every route.
62. ✅ Consistent landmarks: one `main` with `main-content`, labelled header/mobile/sidebar `nav`s, and shell nesting fixed.
63. ✅ Visible focus indicator on all interactive elements.
64. ✅ Global `prefers-reduced-motion` support (animations/transitions reduced to 0.01ms).
65. 🟡 Verify focus trap + focus return for Sheet/Dialog/AlertDialog (Radix provides most of it).
66. 🟡 `aria-live="polite"` added to refresh timestamps, pagination ranges and notification counts; toast audit pending.
67. ✅ Icon-only buttons labelled across shells, forms, social share and shared dashboard controls.
68. ⬜ Alt-text audit: decorative images `alt=""`, informative images describe the content.
69. ✅ Every input has a label or an accessible name (footer email label added).
70. ✅ Form errors use a shared `FormError` with `role="alert"`, `aria-invalid` and `aria-describedby` on auth, admin-user and apply forms.
71. ⬜ Keyboard support for the header mega-menu (Escape, arrow keys, focus return).
72. ⬜ Body scroll lock behind mobile drawer and ad panel.
73. ✅ Touch targets ≥ 44×44 on footer links, compact icon buttons and removable filter chips.
74. ⬜ Correct heading order inside dashboards and cards.
75. ✅ Table semantics: `th scope`, `aria-sort`, caption and sticky header on the applicants table.
76. ✅ Dashboard status chips keep text labels alongside colour (skill match shows a numeric percentage).
77. ⬜ Ad panel: dialog semantics exist; add focus management, pause and "don't show again".
78. ⬜ AI chat widget: keyboard open/close, live region for new messages, focusable log.
79. ⬜ Run axe on 10 key routes and fix every critical/serious issue.
80. ⬜ Publish an accessibility statement page.

## E. Layout and responsiveness (81–100)

81. ⬜ 320px audit: header, footer, job cards, admin tables.
82. ⬜ One container system (`container` + `max-w-7xl` + custom paddings are mixed).
83. ⬜ Scroll offset for in-page anchors under the 72px sticky header (`/#faq`).
84. ✅ Mobile bottom navigation for dashboard/employer/admin shells.
85. ✅ Breadcrumbs on job detail, company detail and blog post pages, with readable labels.
86. ⬜ PageHero: reserve height and guarantee overlay contrast on small screens.
87. ⬜ Tables become stacked cards below `md`.
88. ⬜ Responsive chart containers with min-height and no horizontal overflow.
89. ⬜ Safe-area insets for the floating ad, chat and WhatsApp widgets.
90. ⬜ Landscape-phone layouts for hero and auth forms.
91. ⬜ Tokenize the vertical rhythm (`py-20` repeated by hand).
92. ⬜ Tokenize grid gaps (4/6/8/12 mixed within one section).
93. ⬜ Admin sidebar collapses below `lg` (currently the mobile sheet only).
94. ⬜ Constrain dashboard content width on ultrawide screens.
95. ✅ Route skeletons mirror the dashboard shell layout to avoid navigation shift.
96. ⬜ Print layout for job detail and application confirmation.
97. ⬜ Stress-test 80-character job titles and long company names.
98. ⬜ RTL readiness check (logical `ms-`/`me-` instead of `ml-`/`mr-`).
99. ⬜ No horizontal scroll at 200% zoom or 320px.
100. ⬜ Visual baselines at 360 / 768 / 1280 px.

## F. Components (101–120)

101. ⬜ Unify button sizing (header uses 10px uppercase 40px; default `sm` is 36px).
102. ⬜ Move repeated `border-2 border-gold ring-2 ring-gold/20` overrides into a `brand` button variant.
103. ✅ Route-level layout-matching skeletons plus card/table skeletons across job, admin and employer lists.
104. ✅ Shared `NoResults`/`EmptyState` used across job board, dashboards, moderation, blog and admin lists.
105. ⬜ Dialog width scale + sticky footer for long forms.
106. ⬜ Mobile drawer: add search and current-role shortcut.
107. ⬜ Toast: the `black` variant fights the light theme — theming review for each variant.
108. ✅ Badge variants consolidated into `success`/`warning`/`danger`/`info` with shared icons.
109. ⬜ Input height/radius consistency (40 vs 44 vs 48 in different forms).
110. ⬜ Select, date picker and dropdown aligned to input metrics.
111. ⬜ One radius scale (currently `rounded-lg`, `2xl`, `[2.5rem]`, `[3rem]`).
112. 🟡 Icon-only admin actions have accessible labels; visual tooltips pending.
113. ✅ Job board pagination with page size, range/total and previous/next controls.
114. ⬜ Pick one tab style (underline vs pill) and apply it everywhere.
115. ⬜ Avatar fallbacks use token colours, not per-page classes.
116. ✅ Star rating exposes "N out of 5 stars" via `role="img"` and hides decorative icons.
117. ⬜ Ad panel close button: keep the red affordance, verify focus ring on light.
118. ⬜ Reserve aspect ratios on all image containers to prevent CLS.
119. ⬜ Chart tooltips/legends themed for light and dark.
120. ⬜ Component gallery under `/guidelines` or Storybook (skill hook).

## G. Navigation and wayfinding (121–140)

121. ✅ Active nav state is readable in light (uses `text-primary`).
122. ⬜ Header CTA adapts to auth state (Sign in vs Dashboard).
123. ⬜ Auth-aware account menu (avatar, role, sign out).
124. ⬜ Mobile drawer: collapsible groups instead of a long scroll.
125. ⬜ Footer legal links point to real Terms/Privacy pages (currently `#`).
126. ⬜ Footer newsletter: inline validation and success state.
127. 🟡 Back-to-top exists — verify aria-label and contrast.
128. ⬜ ⌘K command palette for search and navigation.
129. ⬜ Announcement/live-activity bar dismissible and remembered.
130. ✅ Live activity marquee pauses on hover/focus and hides duplicated announcements from assistive tech.
131. ✅ "Back to results" restores the filtered job-board URL saved when a card is opened.
132. ✅ Job filters, sort, view and pagination are URL-driven and survive back/forward navigation.
133. ⬜ 404 suggests popular jobs and search.
134. ⬜ 500 page hides the raw error digest in production.
135. ⬜ Consistent link affordance (underline vs colour-only).
136. ⬜ Sidebar labels match page titles.
137. ✅ Role switcher for admins (all five roles); non-admins see their single current role.
138. ⬜ Sign-out available in every shell (admin currently links to `/login`).
139. ⬜ Sticky apply CTA on job detail (mobile).
140. ⬜ Footer sitemap for deep pages.

## H. Forms and feedback (141–160)

141. ⬜ Shared `FormField` wrapper (label, hint, error, required marker).
142. ⬜ Validate on blur, summary with anchor links on submit.
143. ✅ Password strength meter and accessible show/hide toggle on register/login forms.
144. ✅ `autoComplete` attributes on auth forms.
145. ⬜ Prevent double submit; optimistic pending state on every async action.
146. ⬜ Contact form persists to the database instead of a fake `setTimeout`.
147. ⬜ Newsletter forms validate email format before toasting success.
148. ⬜ Upload: drag-and-drop, progress, type/size validation, error recovery.
149. ⬜ Rich text or Markdown editing for job descriptions.
150. ⬜ Unsaved-changes guard on profile/job/company forms.
151. ⬜ Success screens with next actions, not only a toast.
152. ⬜ Map provider error codes to plain-language messages.
153. ⬜ Consistent required-field indication.
154. ⬜ Multi-step job posting with progress and save-draft.
155. ✅ Removable filter chips with one-click "Reset all" on the job board.
156. 🟡 Debounced search with a clear button on dashboard lists; recent searches still pending.
157. ⬜ Loading spinner inside buttons (`Loader2`), not only text change.
158. ✅ Shared `RouteSkeleton` used by dashboard, employer and admin `loading.tsx`.
159. ⬜ Toast dedupe and max stack; never stack 3+.
160. ✅ Shared `ConfirmDialog` guards job, company, post, applicant and archive deletions.

## I. Data display (161–180)

161. ⬜ Job card salary formatting with period clarity (year vs month).
162. 🟡 Relative dates with absolute date on hover/title added to the notification log; other timestamps pending.
163. ⬜ Saved/bookmark affordance on cards.
164. ✅ Job list result count, sort control and list/grid toggle.
165. ⬜ Job detail: JSON-LD, similar jobs, company summary, benefits.
166. ⬜ Apply flow with resume selection/upload and review step.
167. ⬜ Application timeline with real timestamps.
168. ⬜ Kanban accessible alternative (list view, move via menu).
169. ⬜ Dashboard KPIs read real Postgres data (currently dummy).
170. ✅ Charts: axis labels, units, screen-reader summaries, empty states and themed tooltips/legends.
171. ✅ Tables: row actions, column visibility, caption and sticky header added.
172. ✅ Moderation queue supports A/R shortcuts with undo via toast actions.
173. ✅ Bulk selection bar with select-all, count, export/delete actions and clear on applicants and admin jobs.
174. ✅ CSV export honouring active filters (applicants, users, jobs, companies lists).
175. ⬜ `Intl` number/currency/percent formatting everywhere.
176. ✅ `WidgetErrorBoundary` + `WidgetError` isolate failures per widget on all three dashboards.
177. ⬜ Long company names truncated with tooltip.
178. ⬜ Company page: gallery, benefits, open roles, culture.
179. ⬜ Candidate cards respect privacy (masked contact until unlocked).
180. ✅ "No results" with one-click filter reset across dashboard lists.

## J. Motion, performance and polish (181–200)

181. ✅ Reduced-motion media query.
182. ⬜ Motion budget: remove competing fade + slide + scale + hover transforms.
183. ✅ Removed `AnimatePresence mode="wait"`; routes now fade in without an exit delay.
184. ✅ Header, activity bar and footer are server-rendered; dashboard routes hide them with CSS instead of a client `mounted` gate.
185. 🟡 Below-fold sections are dynamically imported; extend where safe.
186. ⬜ `sizes` + `priority` only on true LCP images.
187. ⬜ Bundle budget and Lighthouse CI gate.
188. ✅ `next/font` subsets latin and uses `display: swap` for both font families.
189. ✅ Ad slider, AI support chat and related widgets wait for first interaction (with an idle fallback).
190. ✅ Route changes use `loading.tsx` skeletons; the full-screen loader is boot-only.
191. ✅ Splash is delayed 250 ms and skipped entirely when the page is already ready.
192. ✅ Activity ticker pauses on hover/focus and is disabled under `prefers-reduced-motion`.
193. ✅ `loading.tsx` added to dashboard, employer and admin route groups.
194. ✅ `error.tsx` per route group plus a shared `RouteError` and `global-error.tsx`.
195. ✅ Public shell renders immediately with the activity bar's fixed height, removing the mount CLS.
196. 🟡 Favicon is SVG with explicit sizes; hosted PNG logo still needs an SVG/AVIF asset from design.
197. ⬜ `prefers-contrast: more` support.
198. ✅ Theme-aware `shadow-elev-1/2/3` scale added and applied to job cards and dashboard cards.
199. ⬜ Design-review checklist in the PR template.
200. ⬜ Quarterly design audit with screenshots of every route (skill hook).

---

## UI visibility compliance — what changed and why

Hard-coded dark surfaces were the root cause of unreadable UI in the default light theme: dark cards with `text-muted-foreground` (dark grey) or white text on a half-transparent light card.

Changed to tokens:

| File | Before | After |
| --- | --- | --- |
| `src/components/shared/footer.tsx` | `bg-[#0B0F17]`, `text-white`, `border-white/5`, muted links on dark | `bg-card`, `text-foreground`, `border-border`, `hover:text-primary` |
| `src/components/job-card.tsx` | `bg-[#151C2B]`, `text-white/70`, `bg-[#0B0F17]` skill chips, `text-[#f6f4ee]/80` | `bg-card`, foreground/muted tokens, `bg-secondary` chips |
| `src/components/blog-post-card.tsx` | `bg-[#151C2B]`, `text-white`, `text-white/60` | `bg-card`, foreground/muted tokens |
| `src/app/blog/page.tsx` | `bg-[#151C2B]`, `text-white`, `bg-white/5` chips, `border-white/10` | tokens + primary chips |
| `src/app/login/page.tsx` | `bg-card/50` + `text-white` (invisible on light) | `bg-card/95` + foreground text |
| `src/app/register/page.tsx` | same as login + `bg-[#151C2B]` divider label | same fix |
| `src/components/theme-toggle.tsx` | `border-white/10`, `hover:bg-white/5` (invisible border) | `border-border`, `hover:bg-secondary` |
| `src/app/layout.tsx` | `themeColor: '#0B0F17'` (dark mobile chrome) | `'#f5f8fc'` |

Still intentionally dark (white text on a dark image/overlay — verified as legible by design, not by measurement):

- `src/components/subscription-section.tsx` — CTA banner over a photo with a black gradient; white copy on ≥60% black overlay.
- `src/components/shared/page-hero.tsx` and the homepage hero — fixed `bg-black/50–60` scrim.
- `src/components/ai-support-widget.tsx` — dark floating assistant panel; all body copy is `text-white`/`text-slate-200` on `#0B0F17`.
- `src/app/contacts/page.tsx` + `contact-map.tsx` — form over a `bg-black/60` overlay with white labels.

Those four are the only remaining hard-coded dark surfaces; everything else now follows `light` / `dark` / `midnight`.

## Next UI pass (highest leverage)

1. Skip link + landmark cleanup + axe run (items 61–79).
2. Replace `DUMMY_JOBS` with `/api/jobs` so cards show real data (item 169).
3. Route-level `loading.tsx` skeletons (items 158, 193).
4. URL-driven search/filter state (item 132).
5. Contrast/colour CI gate + hex-colour lint (items 20, 27).

## UI visibility audit — pass 2 (measured)

Method: in the running dev build, every rendered text node was measured against its composited ancestor background using the WCAG 2.x relative-luminance formula (4.5:1 normal text, 3:1 for ≥24px or ≥18.66px bold). Elements covered by an ancestor `<img>` and elements with a background-image were skipped as false positives, so this is a foreground/background check, not a pixel-diff of photography overlays. Light theme (the app default), desktop width.

### Anomalies found and fixed

| File | Anomaly | Fix |
| --- | --- | --- |
| `src/app/jobs/[id]/page.tsx` | Job description, bullet lists and body copy used cream `text-[#f6f4ee]/80` on a white card (~1.1:1) | `text-muted-foreground`; salary highlight `text-chart-5` → `text-foreground` |
| `src/app/job-card.tsx` | Cream description text on light card | `text-muted-foreground` |
| `src/app/hilladmin/page.tsx` | `bg-card/50` card with white title and cream description | `bg-card/95`, `text-foreground`, `text-muted-foreground`, `border-border` |
| `src/app/employer/settings/components/settings-tabs.tsx` | Active-tab label at `text-primary/80` on tinted pill | `text-muted-foreground` on a solid tint |
| `src/components/star-rating.tsx`, `src/components/testimonials.tsx` | `yellow-400` stars and rating text (~1.5:1 on white) | `amber-600` stars, `amber-700` text |
| `src/components/ai-support-widget.tsx` | 8px unread badge, red-500 | 18px badge, `bg-red-700`, `border-background` |
| `src/components/global-loader/index.tsx` | `text-muted-foreground/60` loading label | `text-muted-foreground` |
| `src/components/shared/page-hero.tsx` | Hero scrim `bg-black/50` left white copy near the 3:1 edge | `bg-black/60` |
| ~30 files (admin, employer, dashboard, support, pricing, opportunities) | Status/priority/semantic text at 300–600 Tailwind steps: yellow/amber-500, emerald-500, green-500, blue-500, purple-500, red-500, rose-500 — 2.1–4.4:1 on light surfaces | Darkened to amber-700, emerald-700, green-800, blue-800, purple-800, red-700, rose-700 |
| `src/app/globals.css` | `--chart-3/4/5` were pale (used for text, e.g. email/salary): 3.3–4.0:1 | Light: `--chart-3 180 65% 28%`, `--chart-4 260 55% 42%`, `--chart-5 15 80% 38%`; `.dark`/`.midnight` keep bright overrides |

### Measured result per route (light theme)

| Route | Failures before | Failures after |
| --- | --- | --- |
| `/` , `/jobs`, `/jobs/job-1`, `/about`, `/contacts`, `/opportunities` | 0–1 | 0 |
| `/browse-candidates`, `/pricing`, `/careers`, `/companies`, `/companies/1` | 0 | 0 |
| `/checkout`, `/dashboard`, `/register`, `/login`, `/employer`, `/features` | 0 | 0 |
| `/admin`, `/admin/users`, `/admin/support` | 1–3 | 0 |
| `/blog`, `/blog/mastering-react-hooks`, `/candidate-profile/user-1` | 0 | 0 |

Known false positives (checked by hand, not changed): white text inside `PageHero`/hero sections that sit on a sibling `<div class="absolute inset-0 bg-black/60">` scrim (e.g. `/guidelines`), and `bg-accent-gradient` buttons whose colour comes from a `background-image` (measured 5.8:1 for white on the gradient's lightest stop). The checker only composites ancestor background colours, so it cannot see either.

Limitation: this is a sampled audit of rendered shells (home, listing, detail, admin, employer, auth, blog, checkout). Modal/dialog contents, hover-only states, employer/candidate dashboards behind data loading, and `bg-accent-gradient` buttons (white on a measured 5.8:1 gradient, skipped because the checker ignores background-image surfaces) were not measured. Deep-linking into every route and clicking through flows is still the item 200 quarterly audit.

## UI visibility audit — pass 3 (light theme, `/jobs/job-2`)

Reported symptom: text unreadable on the job detail page. Measured result after the pass-2 fixes: 0 colour-contrast failures across 97 rendered text nodes, yet the page could still appear blank/faint. Three causes were found and fixed:

| Cause | Effect | Fix |
| --- | --- | --- |
| Global loader (`z-9999`, `bg-background`) unmounted only through a Framer Motion exit animation | When rAF is paused (background tab, reduced motion, throttled device) the opaque overlay never leaves the DOM, so **every page** is covered and all text is invisible | `GlobalLoader` now returns `null` as soon as `isReady` is true (no exit animation dependency) |
| Ad panel auto-opened 1.5 s after load with `bg-black/10 backdrop-blur-[2px]` over the whole page and `aria-modal="true"` | Page copy looked washed out / dimmed; sidebar cards were partly covered | Dimming and blur removed (click-catcher only), `aria-modal` dropped, role changed to `complementary` |
| `disabled:opacity-50` in `button.tsx` | “Applied” button ≈ 2.8:1 — the state text was barely visible | `disabled:bg-muted` + `disabled:text-muted-foreground` + `cursor-not-allowed` ≈ 7.6:1 |

Additional legibility work:

- `--muted-foreground` (light) `215 20% 40%` → `215 25% 32%` (≈8.4:1 on white) — lifts every secondary label site-wide without changing hierarchy.
- Long-form copy in `src/app/jobs/[id]/page.tsx` and `src/app/companies/[id]/page.tsx`: `text-muted-foreground` → `text-foreground/85` (rgba(15,23,41,.85) ≈ 12:1 on white).
- `ad-panel.tsx` “ADVERTISEMENT” chip: solid white background, `whitespace-nowrap`, tighter tracking — the label was being clipped to “ADVERTISEMEN”.

Re-measured after the changes: `/jobs/job-2` 97 text nodes / 0 failures; `/jobs` and `/admin` unchanged apart from the intentional hero-scrim false positives. `npm run typecheck` exit 0.
