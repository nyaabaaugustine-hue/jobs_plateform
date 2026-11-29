import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading fallback for the `/jobs` list.
 *
 * Deliberately *not* `loading.tsx`: a segment-level `loading.tsx` at `jobs/`
 * also wraps `jobs/[id]`, and its shell flushes with status 200 before the
 * detail page can run `notFound()` — React then marks the boundary
 * `data-dgst="NEXT_NOT_FOUND"` but keeps the skeleton, so a missing job
 * answered 200 (the soft-404 defect). Backing a `<Suspense>` inside
 * `jobs/page.tsx` keeps the instant skeleton for the list only.
 */
export default function JobsSkeleton() {
  return (
    <main id="main-content" className="flex flex-1 bg-secondary/30">
      <aside className="hidden w-80 border-r bg-background p-4 lg:block" aria-hidden="true">
        <Skeleton className="h-[520px] w-full rounded-xl" />
      </aside>
      <div className="flex-1 p-4 lg:p-6">
        <Skeleton className="h-8 w-40 rounded-lg" />
        <Skeleton className="mt-2 h-4 w-32 rounded-md" />
        <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-64 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </main>
  );
}
