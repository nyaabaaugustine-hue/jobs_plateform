import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Layout-matching placeholder used by route `loading.tsx` files. It mirrors the
 * dashboard shell structure (title bar, KPI row, cards) so navigation does not
 * cause a large layout shift.
 */
export function RouteSkeleton({
  title = 'Loading page',
  kpis = 4,
  cards = 3,
}: {
  title?: string;
  kpis?: number;
  cards?: number;
}) {
  return (
    <div className="space-y-8" role="status" aria-busy="true" aria-label={title}>
      <span className="sr-only">{title}</span>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: kpis }).map((_, index) => (
          <Card key={`kpi-${index}`}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-20" />
              <Skeleton className="mt-2 h-3 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader><Skeleton className="h-5 w-40" /></CardHeader>
            <CardContent><Skeleton className="h-64 w-full" /></CardContent>
          </Card>
        </div>
        <div className="space-y-6 lg:col-span-4">
          {Array.from({ length: cards }).map((_, index) => (
            <Card key={`card-${index}`}>
              <CardHeader><Skeleton className="h-5 w-32" /></CardHeader>
              <CardContent><Skeleton className="h-24 w-full" /></CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

export default RouteSkeleton;
