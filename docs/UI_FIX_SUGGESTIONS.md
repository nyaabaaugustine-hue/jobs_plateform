# UI Remediation Plan — Professional Recommendations

Scope: legibility and visual quality of the default light theme, based on a measured WCAG 2.2 AA audit of 30 rendered routes (thresholds 4.5:1 body text, 3:1 large text and UI boundaries). Ordered by user impact per hour of work.

---

## 1. What was actually broken (and is now fixed)

| Class of defect | Example | Root cause | Resolution |
| --- | --- | --- | --- |
| Dark-theme copy left on light surfaces | Job detail description rendered in cream `#f6f4ee` on a white card (≈1.1:1) | Hard-coded colours written for the original dark design | Replace with semantic tokens (`text-foreground`, `text-muted-foreground`) |
| Mid-tone semantic colours used as text | Status pills in `yellow-500`, `emerald-500`, `red-500` (2.1–4.4:1) | Tailwind 500/600 steps were chosen for dark backgrounds | Fixed scale: `amber-700`, `emerald-700`, `green-800`, `blue-800`, `purple-800`, `red-700` |
| Pale chart tokens used as text | `text-chart-3/4/5` for email and salary (3.3–4.0:1) | Chart palettes are tuned for data marks, not copy | Light-theme `--chart-*` darkened; dark/midnight keep bright values |
| Transparent light cards | `bg-card/50` with white headings | Alpha reduced past readability | `bg-card/95` + foreground text |
| Overlay wash-out | Ad panel opened itself with `bg-black/10 backdrop-blur`, dimming the page it sat on | Non-modal content treated as a modal | Dimming/blur removed, panel re-roled to `role="complementary"`; page copy stays at full contrast |
| Faint disabled state | “Applied” button at `disabled:opacity-50` (≈2.8:1) | Global opacity used to signal state | `disabled:bg-muted` + `disabled:text-muted-foreground` + `cursor-not-allowed` (≈6.7:1) |
| Light secondary copy | `--muted-foreground: 215 20% 40%` | Tuned for aesthetics, not for small sizes | `215 25% 32%` (≈8.4:1 on white, still distinct from body) |

## 2. Next 10 fixes, in order

1. **Consolidate the type hierarchy into three text roles.** `--foreground` (primary), `--muted-foreground` (secondary ≥ 7:1), `--disabled-foreground`. Ban ad-hoc `text-slate-400/500`, `text-gray-500`, `text-white/70` in light surfaces with a lint rule (`no-restricted-syntax` on class strings) — this is how the cream-on-white bugs entered.
2. **Cap alpha on surfaces, not on text.** `bg-x/50` is acceptable; `text-x/50` is not. Add a lint rule for `text-(foreground|muted-foreground|card-foreground)/[0-7]`.
3. **Make the ad panel and live ticker non-blocking.** Auto-opening promotions must never dim, blur, or cover primary content. Keep them in a reserved slot (sidebar) or delay until scroll, and never mark them `aria-modal`.
4. **Give the sticky header a solid background and a scroll offset.** Content currently scrolls under a translucent bar; add `bg-background/95 backdrop-blur` plus `scroll-padding-top` on `html` so anchors and in-page jumps don’t land under it.
5. **Fix icon-only controls.** Theme toggle, share buttons, and card actions need `aria-label` (already partially present) and 44×44 px hit areas; outline icon buttons on white need `border-input` at ≥3:1.
6. **Form states.** Define and apply `placeholder:text-muted-foreground`, `focus-visible:ring-ring`, `aria-invalid` red-700 border, and an inline error message slot. Placeholders must never be the only label.
7. **Status system as data, not markup.** One `StatusBadge` component mapping status → token pair (`success`, `warning`, `info`, `danger`, `neutral`) with light/dark values. Removes the ~30 files of per-page colour tweaks.
8. **Remove decorative gradients from text-bearing CTAs.** `bg-accent-gradient` resets `background-color` to transparent and hides the real contrast ratio from tooling; either bake the gradient into a token or use solid `bg-primary`. Verify white-on-gradient ≥ 4.5:1 at both stops (current: 5.8:1).
9. **Add a contrast gate to CI.** Run `axe-core`/`pa11y` against five representative routes in Playwright with `color-contrast` enabled; fail the build on new violations. Without it this regresses within a sprint.
10. **Document the dark-surface exception list.** Hero, subscription banner, contact overlay and AI assistant are intentionally dark-with-white. Record them in one place so future audits don’t re-open them, and cover them with a test that asserts the scrim is present.

## 3. Design-system hygiene

- **Tokens only.** No raw hex or `text-white` on a light background. Add `docs/design-tokens.md` listing every token with its computed light/dark value and contrast against `--background` and `--card`.
- **Dark and midnight parity.** When a token changes for light, check the other two themes; three themes × one token table is the only sustainable model.
- **Elevation and spacing.** Standardise on three shadows and a 4/8/12/16/24/32 spacing scale; the current mix of `shadow-sm/md/lg` and custom shadows reads as inconsistent density.
- **Typography.** One display face (headline), one text face (body), three sizes for body copy (14/16/18). `text-[10px]` and `text-[9px]` are below comfortable reading; reserve them for badges with ≥ 4.5:1 contrast and never for prose.
- **Focus and motion.** Global `:focus-visible` ring already exists — keep it, and never remove outlines without a replacement. Respect `prefers-reduced-motion` (already wired) for the marquee, ad panel and toast animations.

## 4. Verification standard

- Every visual change ships with the route it was measured on and the before/after ratio.
- Audit **modal, hover, focus, disabled, loading and empty** states, not just the default render — the ad overlay and disabled button defects were both invisible to the default-state audit.
- Sample at 390 px, 768 px and 1440 px; sticky/overlay bugs are width-dependent.
- Re-run the audit after every token change; treat a 4.49:1 result as a failure, not “close enough”.
