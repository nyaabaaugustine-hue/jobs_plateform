'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ChartEmptyState } from '@/components/shared/chart-empty-state';

export type LocationCount = { location: string; total: number };

const BARS = ['bg-primary', 'bg-accent', 'bg-chart-3', 'bg-chart-4', 'bg-muted-foreground'];

export default function LocationBreakdown({
  locations,
  loading = false,
}: {
  locations?: LocationCount[];
  loading?: boolean;
}) {
  const rows = useMemo(() => {
    const source = (locations ?? []).filter((entry) => Number(entry.total) > 0);
    const total = source.reduce((sum, entry) => sum + Number(entry.total), 0);
    const top = source.slice(0, 4);
    const rest = source.slice(4);
    const restTotal = rest.reduce((sum, entry) => sum + Number(entry.total), 0);
    const items = top.map((entry, index) => ({
      name: entry.location,
      value: Number(entry.total),
      percent: total ? Math.round((Number(entry.total) / total) * 100) : 0,
      color: BARS[index % BARS.length],
    }));
    if (restTotal > 0) {
      items.push({
        name: 'Other',
        value: restTotal,
        percent: total ? Math.round((restTotal / total) * 100) : 0,
        color: 'bg-muted-foreground',
      });
    }
    return items;
  }, [locations]);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>Jobs by Location</CardTitle>
        <CardDescription>Active listings grouped by their location.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 space-y-4">
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
                <div className="h-2 w-full animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : rows.length > 0 ? (
          rows.map((loc) => (
            <div key={loc.name}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{loc.name}</span>
                <span className="shrink-0 text-muted-foreground">
                  {loc.value.toLocaleString()} · {loc.percent}%
                </span>
              </div>
              <Progress value={loc.percent} className="h-2" indicatorClassName={loc.color} />
            </div>
          ))
        ) : (
          <ChartEmptyState message="No location data available yet." />
        )}
      </CardContent>
    </Card>
  );
}
