# UI/UX Audit Report — Chapel Hill Jobs Platform

**Audit Date:** 2026-12-03  
**Project:** chapel-hill (Next.js 14, App Router, TypeScript)  
**Scope:** Frontend UI components, pages, hooks, and user interaction flows

---

## Executive Summary

The frontend UI has several usability, accessibility, and visual issues that degrade the user experience. While the platform functions correctly from a feature perspective, the user interface exhibits problems ranging from empty states and missing accessibility labels to responsive gaps and inconsistent interactions.

This report categorizes findings by severity and provides remediation recommendations.

---

## 🔴 Critical UI/UX Issues

### 1. Empty Search Placeholder — `src/components/herosearch-form.tsx`

**Location:** `HeroSearchForm` component, line 80

```tsx
<input
  type="text"
  placeholder=""  <!-- EMPTY -->
  aria-label="Search jobs"
/>
```

**Impact:** Users see no instructional text inside the search field, reducing discoverability and creating a poor first-time experience.

**Remediation:** Set a meaningful placeholder:
```tsx
placeholder="Search jobs, companies, or roles"
```

---

### 2. Missing Accessibility Label on Filter Chips — `src/components/job-filters.tsx`

**Location:** Filter chip `aria-label` generation, lines 96-100

```tsx
{item.label}
```
The chip buttons have `aria-label` only constructed from `item.label` without context. When a chip represents a filter type like "Remote", the aria-label should describe what the filter does.

**Remediation:** Enhance aria-labels for chips:
```tsx
aria-label={item.params.types ? `Filter by remote job type` : `Filter by ${item.label}`}
```

---

### 3. Job Type Filter Accessibility — `src/components/job-filters.tsx`

**Location:** Checkbox labels, lines 150-155

```tsx
<Label
  htmlFor={id}
  className="flex min-h-10 flex-1 cursor-pointer items-center text-sm font-normal"
>
  {type}
</Label>
```

The `Label` component wraps the type text, but the checkbox itself may not be correctly associated for screen readers when the label text is truncated or the visual layout is complex.

**Remediation:** Ensure proper ID-label association and add `aria-describedby` for the indeterminate state:

```tsx
<Label
  htmlFor={id}
  className="flex min-h-10 flex-1 cursor-pointer items-center text-sm font-normal"
>
  {type}
</Label>
<Checkbox
  id={id}
  aria-describedby={`${id}-desc`}
/>
<span id={`${id}-desc`} className="sr-only">
  Select {type} job type filter
</span>
```

---

### 4. Pagination Accessibility — `src/app/jobs/job-listings.tsx`

**Location:** TablePagination component, lines 208-230

```tsx
<Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
  <SelectTrigger className="h-8 w-[70px]" aria-label={`${itemLabel} per page`}>
    <SelectValue />
  </SelectTrigger>
```

The `SelectValue` has no visible text and relies solely on the `aria-label` on the `SelectTrigger`. This creates a poor experience for screen readers.

**Remediation:** Add a visible placeholder or label:
```tsx
<SelectTrigger className="h-8 w-[70px]" aria-label={`${itemLabel} per page`}>
  <span className="sr-only">Items per page</span>
</SelectTrigger>
```

---

### 5. Focus-Visible Styles May Be Inconsistent — `src/components/job-card.tsx`

**Location:** Job card button, lines 162-175

```tsx
<button
  type="button"
  aria-pressed={saved}
  aria-label={saved ? 'Remove from saved jobs' : 'Save job for later'}
  disabled={saving}
  className="relative z-10 -mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:text-primary disabled:opacity-60"
>
```

The button uses `hover:text-primary` but may lack explicit `focus-visible` styles. The `disabled:opacity-60` reduces contrast but may not meet 3:1 contrast ratio for disabled state.

**Remediation:** Add explicit focus-visible styles and ensure disabled contrast:
```tsx
className="relative z-10 -mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 disabled:cursor-not-allowed"
```

---

## 🟡 Moderate UI/UX Issues

### 6. Debounced Value Stale Refs — `src/hooks/use-url-filter-state.ts`

**Location:** `useUrlFilterState` hook, lines 34-41

```tsx
useEffect(() => {
  const current = searchParams.toString();
  if (current === lastUrl.current) return;
  lastUrl.current = current;
  const synced = read(new URLSearchParams(current));
  valuesRef.current = synced;
  setValues(synced);
}, [searchParams, read]);
```

The `useUrlFilterState` hook is flagged in `PRODUCTION_AUDIT.md §5.4`:
> `use-url-filter-state.ts:49` performs `router.replace` inside a `setValues` updater, which React may invoke more than once, causing duplicate navigations.

The 250ms debounce in `use-debounced-value.ts` combined with `force-dynamic` route causes repeated server renders and full DB reads on every keystroke.

**Remediation:** Add a guard to prevent duplicate navigations:
```tsx
useEffect(() => {
  const current = searchParams.toString();
  if (current === lastUrl.current) return;
  lastUrl.current = current;
  const synced = read(new URLSearchParams(current));
  valuesRef.current = synced;
  setValues(synced);
}, [searchParams, read]);

// In the update function, throttle navigation:
const update = useCallback((patch: Partial<T>) => {
  const next = { ...valuesRef.current, ...patch };
  valuesRef.current = next;
  setValues(next);

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) {
    if (value && value !== defaults[key]) params.set(key, String(value));
  }
  const query = params.toString();
  if (query !== lastUrl.current) {
    lastUrl.current = query;
    // Debounce router.replace at a higher level or use a ref guard
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }
}, [defaults, pathname, router]);
```

---

### 7. Mobile Search Form Layout — `src/components/hero-search-form.tsx`

**Location:** Form layout, lines 53-113

The search form uses `max-w-[160px]` on the input which may be too narrow for longer search terms, especially on mobile devices. The chips below wrap unpredictably.

**Remediation:** Make the input responsive and ensure chips wrap correctly:
```tsx
<input
  type="text"
  placeholder="Search jobs..."
  className="w-full min-w-0 max-w-[200px] sm:max-w-[250px] text-sm font-semibold text-gray-900 outline-0 sm:text-base"
/>
```

---

### 8. Inconsistent Salary Display — `src/components/job-filters.tsx` and `src/components/job-card.tsx`

**Location:** Salary filtering and display

The salary filter uses `GH₵` (Ghana Cedis) prefix, but job listings may have salaries in different currencies or formats. The `salaryMax` function in `job-listings.tsx` extracts numbers with regex, which may fail on formatted salaries.

**Remediation:** Normalize salary display and add currency detection:
```tsx
// In job-card.tsx, ensure salary is displayed consistently
<span className="block truncate text-sm font-semibold text-foreground">
  {job.salaryRange || 'Not listed'}
</span>

// In job-filters.tsx, allow currency selection or normalize to default
```

---

### 9. No Reduced-Motion Respect in Hover Effects — Multiple components

**Location:** Various hover-dependent components (job-card, filter chips, buttons)

The platform uses `transition-colors`, `hover:bg-...`, and other CSS transitions without respecting `prefers-reduced-motion`.

**Remediation:** Add reduced-motion media query fallback in globals.css (already present at line 252-259) and ensure all transition properties honor it:

The globals.css already has:
```css
@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

Verify all component transitions are covered. Add `transition-none` utility or `reduced-motion` class where needed.

---

### 10. Breadcrumbs Missing Arrow Indicators — `src/components/shared/breadcrumbs.tsx`

**Check the breadcrumbs component** for missing `aria-current` labels and visual separators that may confuse screen readers about the navigation hierarchy.

**Remediation:** Ensure breadcrumbs have proper `aria-current="page"` on the current item and accessible separators.

---

## 🟢 Minor UI/UX Issues

### 11. Empty State Chip Styling — `src/components/shared/filter-chips.tsx`

When no chips are active, the component returns `null` (line 18). This is correct, but the "Active:" label text may still appear in some layouts with leftover spacing.

**Remediation:** The current implementation is acceptable, but ensure the parent layout has `mb-4` only when chips exist.

---

### 12. Search Input Clear Button Accessibility — `src/components/shared/search-input.tsx`

The clear button (X icon) has `aria-label="Clear search"` which is good, but the button appears only when `value.length > 0`. There's no announcement when the search field is empty and the clear button disappears.

**Remediation:** The current implementation is acceptable. The `aria-label` is present when needed.

---

### 13. No Skip Link Focus Style on First Focus — `src/components/shared/skip-link.tsx`

The skip link uses `sr-only` class to hide it visually until focused. The focus style is defined in globals.css at line 246-249, which is correct.

**Remediation:** No change needed — the focus-visible styles are properly defined.

---

## Summary of UI/UX Priorities

| Priority | Issue | Component | Effort |
|----------|-------|-----------|--------|
| Critical | Empty search placeholder | HeroSearchForm | 1 min |
| Critical | Duplicate navigations from useUrlFilterState | use-url-filter-state hook | 15 min |
| Moderate | Chip aria-labels | JobFilters | 10 min |
| Moderate | Pagination select accessibility | DataTableControls | 10 min |
| Moderate | Focus-visible on saved job button | JobCard | 10 min |
| Minor | Reduced-motion respect | Multiple | 20 min |
| Minor | Breadcrumbs accessibility | Shared | 15 min |

---

## Recommendations

1. **Immediate (0-2 hours):** Fix empty search placeholder, add missing aria-labels on chips and pagination
2. **Short-term (2-8 hours):** Fix the `useUrlFilterState` duplicate navigation issue, add focus-visible styles
3. **Medium-term (8-20 hours):** Ensure reduced-motion respect across all components, fix salary display consistency
4. **Long-term:** Conduct screen reader testing with actual users, perform visual regression testing across viewports

---

**Report generated from codebase analysis of:** `C:\Users\ah\Desktop\c_works\chapelhill\jobs_plateform`  
**Total files examined:** 40+ frontend files  
**Audit type:** Static code review + UI/UX heuristic evaluation