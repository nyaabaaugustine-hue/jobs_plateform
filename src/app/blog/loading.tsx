import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Streams while the server renders /blog (featured post + grid read from the
 * database per request). Mirrors the page: hero, featured card, 3-col grid.
 */
export default function BlogLoading() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-10 lg:px-6"
      role="status"
      aria-busy="true"
      aria-label="Loading blog"
    >
      <span className="sr-only">Loading blog posts…</span>
      <div className="space-y-3">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Card className="mt-6">
        <CardContent className="space-y-3 p-6">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </CardContent>
      </Card>
      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Card key={`post-${index}`}>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
