'use client';

import { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Area, CartesianGrid, ComposedChart, Line, XAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type SeriesPoint = { date: string; applications: number; activeJobs: number; newUsers: number };

const chartConfig = {
  applications: { label: 'Applications', color: 'hsl(var(--chart-1))' },
  activeJobs: { label: 'Active Jobs', color: 'hsl(var(--chart-2))' },
  newUsers: { label: 'New Users', color: 'hsl(var(--chart-3))' },
} satisfies ChartConfig;

type SeriesKey = 'all' | 'applications' | 'activeJobs' | 'newUsers';

export function PlatformActivityChart() {
  const [days, setDays] = useState('90');
  const [focus, setFocus] = useState<SeriesKey>('all');
  const [data, setData] = useState<SeriesPoint[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('No token');
        const res = await fetch(`/api/admin/analytics/series?days=${days}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Failed');
        const json = (await res.json()) as { series: SeriesPoint[] };
        if (!cancelled) setData(json.series ?? []);
      } catch {
        if (!cancelled) setData([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [days]);

  const chartData = useMemo(() => data ?? [], [data]);
  const activeConfig = useMemo(() => {
    if (focus === 'all') return chartConfig;
    return { [focus]: chartConfig[focus] } as ChartConfig;
  }, [focus]);

  return (
    <Card className="gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10">
      <CardHeader className="gap-1 p-4 pb-0">
        <CardTitle className="text-base font-medium leading-none">Platform Activity</CardTitle>
        <CardDescription>
          <span className="hidden sm:block">Applications, active jobs, and new users over time</span>
          <span className="sm:hidden">Activity over time</span>
        </CardDescription>
        <CardAction className="flex items-center gap-2">
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger size="sm" className="w-28">
              <SelectValue placeholder="Period" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Period</SelectLabel>
                <SelectItem value="30">30 days</SelectItem>
                <SelectItem value="90">3 months</SelectItem>
                <SelectItem value="180">6 months</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select value={focus} onValueChange={(value) => setFocus(value as SeriesKey)}>
            <SelectTrigger size="sm" className="w-32">
              <SelectValue placeholder="All metrics" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Metrics</SelectLabel>
                <SelectItem value="all">All metrics</SelectItem>
                <SelectItem value="applications">Applications</SelectItem>
                <SelectItem value="activeJobs">Active jobs</SelectItem>
                <SelectItem value="newUsers">New users</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" asChild>
            <a href="/admin/analytics">View report</a>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {loading ? (
          <div className="h-80 w-full animate-pulse rounded-lg bg-muted" />
        ) : (
          <ChartContainer config={activeConfig} className="aspect-auto h-80 w-full">
            <ComposedChart data={chartData} margin={{ top: 0, right: 8, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="fillApplications" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-applications)" stopOpacity={0.36} />
                  <stop offset="95%" stopColor="var(--color-applications)" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeOpacity={0.5} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={48}
                tickFormatter={(value) => {
                  try {
                    return format(parseISO(String(value)), 'MMM d');
                  } catch {
                    return String(value);
                  }
                }}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    className="w-52"
                    indicator="line"
                    labelFormatter={(value) => {
                      try {
                        return format(parseISO(String(value)), 'd MMMM yyyy');
                      } catch {
                        return String(value);
                      }
                    }}
                  />
                }
              />
              <ChartLegend verticalAlign="top" content={<ChartLegendContent className="mb-5 justify-end" />} />
              {(focus === 'all' || focus === 'applications') && (
                <Area
                  dataKey="applications"
                  type="natural"
                  fill="url(#fillApplications)"
                  stroke="var(--color-applications)"
                  strokeWidth={1.25}
                  dot={false}
                  fillOpacity={1}
                />
              )}
              {(focus === 'all' || focus === 'activeJobs') && (
                <Line dataKey="activeJobs" type="natural" stroke="var(--color-activeJobs)" strokeWidth={1.4} dot={false} />
              )}
              {(focus === 'all' || focus === 'newUsers') && (
                <Line dataKey="newUsers" type="natural" stroke="var(--color-newUsers)" strokeWidth={1.2} dot={false} />
              )}
            </ComposedChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
