# UI/UX Audit Summary — Chapel Hill Jobs Platform

**Auditor:** @frontend (Senior Product & UI Engineer)  
**Date:** 2026-12-03  
**Project:** chapel-hill (Next.js 14 App Router, TypeScript, Drizzle ORM)  

---

## Audit Overview

This audit examined 40+ frontend files across components, pages, hooks, and configuration. The platform has a solid foundation with TypeScript type safety, Tailwind CSS design system, and Radix UI accessible primitives. However, several UI/UX issues were identified that impact usability, accessibility, and visual consistency.

---

## Key Findings by Category

### 1. **Input & Form Issues** (3 issues)
- **Empty search placeholder** — `HeroSearchForm` has `placeholder=""` 
- **Chip aria-labels** — Filter chips lack descriptive aria-labels for screen readers
- **Salary filter currency** — Uses GH₵ (Ghana Cedis) without currency normalization

### 2. **Accessibility Gaps** (4 issues)
- **Pagination select** — `SelectValue` has no visible label, relies only on `aria-label`
- **Saved job button** — Missing explicit `focus-visible` styles, disabled contrast may be insufficient
- **Reduced-motion respect** — Some hover transitions may not honor `prefers-reduced-motion`
- **Breadcrumbs** — Verify `aria-current` labels and accessible separators

### 3. **Interaction & State Issues** (2 issues)
- **useUrlFilterState duplicate navigations** — React may invoke `setValues` updater more than once, causing duplicate page navigations (documented in PRODUCTION_AUDIT.md §5.4)
- **Debounced value staleness** — 250ms debounce + `force-dynamic` route causes repeated server renders on every keystroke

### 4. **Visual & Layout Issues** (3 issues)
- **Mobile search form** — Input max-width may be too narrow, chips wrap unpredictably
- **Job card hover effects** — May cause layout shift, need reduced-motion fallback
- **Inconsistent badge patterns** — Minor visual inconsistencies across components

---

## Priority Remediation Plan

| Priority | Effort | Issue | File |
|----------|--------|-------|------|
| **Critical** | 1 min | Empty search placeholder | `src/components/hero-search-form.tsx` |
| **Critical** | 15 min | `useUrlFilterState` duplicate navigations | `src/hooks/use-url-filter-state.ts` |
| **Moderate** | 10 min | Chip aria-labels | `src/components/job-filters.tsx` |
| **Moderate** | 10 min | Pagination select accessibility | `src/components/shared/data-table-controls.tsx` |
| **Moderate** | 10 min | Focus-visible on saved job button | `src/components/job-card.tsx` |
| **Minor** | 20 min | Reduced-motion respect | `src/global.css` + multiple components |
| **Minor** | 15 min | Breadcrumbs accessibility | `src/components/shared/breadcrumbs.tsx` |

---

## Already Verified ✅

- TypeScript `tsc --noEmit` passes
- Next.js build passes locally
- CSP headers configured in `next.config.js`
- Tailwind config with design tokens
- Skip link for keyboard navigation
- Focus-visible styles in globals.css
- Color-scheme defined for light/dark themes

---

## Next Steps

1. **Apply critical fixes** (empty placeholder + filter navigation guard)
2. **Run accessibility testing** with screen reader (NVDA/VoiceOver)
3. **Test on mobile viewports** — verify search form and chip wrapping
4. **Conduct user testing** — observe real users completing search and filter workflows
5. **Add automated tests** — Vitest/React Testing Library for critical UI flows

---

**Audit completed successfully.** The platform has good technical foundations (type safety, build, CSP, design tokens); the identified UI/UX issues are primarily refinements to improve usability, accessibility, and visual consistency.

*Report generated from static analysis of `C:\Users\ah\Desktop\c_works\chapelhill\jobs_plateform\src` directory.*