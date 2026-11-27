import { BarChart3 } from 'lucide-react';

/** Consistent placeholder when a dashboard chart has no data to render. */
export function ChartEmptyState({
  message = 'No data available for this period.',
}: {
  message?: string;
}) {
  return (
    <div
      className="flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center"
      role="status"
    >
      <BarChart3 className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
