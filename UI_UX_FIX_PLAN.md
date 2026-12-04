# UI/UX Fix Plan — Chapel Hill Jobs Platform

**Plan Date:** 2026-12-03  
**Priority:** Critical → Moderate → Minor  
**Estimated Time:** ~60 minutes total

---

## Phase 1: Critical Fixes (15 minutes)

### Fix 1: Empty Search Placeholder
**File:** `src/components/hero-search-form.tsx`  
**Line:** 80  
**Change:** `placeholder=""` → `placeholder="Search jobs, companies, or roles"`

### Fix 2: useUrlFilterState Duplicate Navigations
**File:** `src/hooks/use-url-filter-state.ts`  
**Lines:** 43-58 (update function)  
**Change:** Add guard to prevent duplicate `router.replace` calls when searchParams hasn't actually changed.

---

## Phase 2: Moderate Fixes (30 minutes)

### Fix 3: Chip Aria-Labels
**File:** `src/components/job-filters.tsx`  
**Lines:** 96-100 (chip button onClick)  
**Change:** Enhance aria-labels to describe what the filter does, not just the label text.

### Fix 4: Pagination Select Accessibility
**File:** `src/components/shared/data-table-controls.tsx`  
**Lines:** 148-150 (SelectTrigger)  
**Change:** Add visible `sr-only` placeholder text inside SelectTrigger.

### Fix 5: Focus-Visible on Saved Job Button
**File:** `src/components/job-card.tsx`  
**Lines:** 162-175 (save button)  
**Change:** Add explicit `focus-visible:outline-none focus-visible:ring-primary` styles and ensure disabled contrast.

---

## Phase 3: Minor Fixes (15 minutes)

### Fix 6: Reduced-Motion Respect Verification
**File:** `src/global.css`  
**Lines:** 252-259 (already present)  
**Change:** Verify all transition properties honor `prefers-reduced-motion`. Add `reduced-motion` utility classes where needed.

### Fix 7: Breadcrumbs Accessibility
**File:** `src/components/shared/breadcrumbs.tsx`  
**Change:** Add `aria-current="page"` to current item and ensure accessible separators.

### Fix 8: Skip Link Focus Enhancement
**File:** `src/components/shared/skip-link.tsx`  
**Change:** Ensure focus-visible styles are properly applied (already in globals.css).

---

## Implementation Order

1. **Fix 1** — Empty placeholder (1 min)
2. **Fix 2** — Navigation guard (10 min)
3. **Fix 3** — Chip aria-labels (10 min)
4. **Fix 4** — Pagination select (10 min)
5. **Fix 5** — Saved job button focus (10 min)
6. **Fix 6** — Reduced-motion verification (5 min)
7. **Fix 7** — Breadcrumbs (5 min)
8. **Fix 8** — Skip link (optional, already done)

---

## Rollback Plan

Each fix is isolated to a single component/file. If any fix causes issues:
- Revert the specific file change
- Test `npm run typecheck` and `npm run build`
- The fixes are additive (only improving accessibility/UX), no breaking changes expected

---

## Verification Steps

After all fixes:
1. `npx tsc --noEmit` — must pass
2. `npm run build` — must pass
3. Manual test: verify search placeholder appears, filter chips have aria-labels, pagination select is readable, saved job button gets focus ring
4. Test with reduced-motion enabled in browser dev tools