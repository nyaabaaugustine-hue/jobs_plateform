import { Skeleton } from '@/components/ui/skeleton';

/**
 * Generic route-level loading skeleton. Kept deliberately neutral (heading +
 * card grid) so it reads sensibly for any public page that has no dedicated
 * loading state, rather than implying a specific page layout.
 */
export default function Loading() {
  return (
    <main id="main-content" className="flex-1 bg-background">
      <div className="container mx-auto max-w-7xl px-6 py-16 lg:px-12">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="mt-4 h-5 w-96 max-w-full rounded-lg" />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-56 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </main>
  );
}
