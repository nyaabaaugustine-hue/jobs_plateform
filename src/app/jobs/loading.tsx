import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Streams while the server renders the listings (the page reads the database
 * per request), so first paint arrives immediately instead of a blank frame.
 * Mirrors /jobs: hero, breadcrumbs, filter bar, then the card list.
 */
export default function JobsLoading() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-10 lg:px-6"
      role="status"
      aria-busy="true"
      aria-label="Loading jobs"
    >
      <span className="sr-only">Loading jobs…</span>
      <div className="space-y-3">
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="mt-6 h-10 w-full" />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Card key={`job-${index}`}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="space-y-4">
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
