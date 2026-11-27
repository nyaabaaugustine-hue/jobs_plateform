'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ArrowUp, ArrowDown, Download, Star } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

type KpiCardProps = {
  title: string;
  value: string;
  trend?: string;
  icon: React.ReactNode;
  trendDirection?: 'up' | 'down';
};

export default function KpiCard({ title, value, trend, icon, trendDirection = 'up' }: KpiCardProps) {
  const [favorite, setFavorite] = useState(false);
  const storageKey = `kpi-favorite:${title}`;

  useEffect(() => {
    try {
      setFavorite(window.localStorage.getItem(storageKey) === '1');
    } catch {
      // localStorage can be unavailable in private mode; favourites simply stay local.
    }
  }, [storageKey]);

  const toggleFavorite = () => {
    const next = !favorite;
    setFavorite(next);
    try {
      window.localStorage.setItem(storageKey, next ? '1' : '0');
    } catch {
      // Ignore storage failures.
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Metric', 'Value', 'Trend'],
      [title, value, trend ?? ''],
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={toggleFavorite}
            aria-label={favorite ? `Remove ${title} from favourites` : `Add ${title} to favourites`}
          >
            <Star className={cn('h-3.5 w-3.5', favorite && 'fill-current text-amber-500')} />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={exportCsv} aria-label={`Export ${title} as CSV`}>
            <Download className="h-3.5 w-3.5" />
          </Button>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
            {icon}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {trend && (
            <div className="flex items-center text-xs text-muted-foreground">
            <p className={cn(
                "flex items-center gap-1",
                trendDirection === 'up' ? 'text-emerald-700' : 'text-rose-600'
            )}>
                {trendDirection === 'up' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                {trend}
            </p>
            </div>
        )}
      </CardContent>
    </Card>
  );
}

export function KpiCardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <Skeleton className="h-4 w-2/4" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-7 w-1/3" />
        <Skeleton className="h-3 w-3/5 mt-2" />
      </CardContent>
    </Card>
  );
}
