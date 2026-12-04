import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Streams while the server renders /companies (directory read from the
 * database per request). Mirrors the page: hero then the responsive card grid
 * (1 / 2 / 3 / 4 columns).
 */
export default function CompaniesLoading() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-10 lg:px-6"
      role="status"
      aria-busy="true"
      aria-label="Loading companies"
    >
      <span className="sr-only">Loading companies…</span>
      <div className="space-y-3">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Card key={`company-${index}`}>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-12 w-12 rounded-full" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
