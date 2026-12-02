'use client';

import { useMemo } from 'react';
import { Pie, PieChart, ResponsiveContainer, Tooltip, Legend, Cell, Label } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart';
import { ChartEmptyState } from '@/components/shared/chart-empty-state';

export type RoleCount = { role: string; total: number };

const ROLE_LABELS: Record<string, string> = {
  jobSeeker: 'Job Seekers',
  employer: 'Employers',
  recruiter: 'Recruiters',
  hiringManager: 'Hiring Managers',
  admin: 'Admins',
};

const FILLS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

const chartConfig = {
  users: { label: 'Users' },
  'Job Seekers': { label: 'Job Seekers', color: 'hsl(var(--chart-1))' },
  Employers: { label: 'Employers', color: 'hsl(var(--chart-2))' },
  Recruiters: { label: 'Recruiters', color: 'hsl(var(--chart-3))' },
  'Hiring Managers': { label: 'Hiring Managers', color: 'hsl(var(--chart-4))' },
  Admins: { label: 'Admins', color: 'hsl(var(--chart-5))' },
};

export default function UserDistributionChart({
  roles,
  loading = false,
}: {
  roles?: RoleCount[];
  loading?: boolean;
}) {
  const data = useMemo(
    () =>
      (roles ?? [])
        .filter((entry) => Number(entry.total) > 0)
        .map((entry, index) => ({
          name: ROLE_LABELS[entry.role] ?? entry.role,
          value: Number(entry.total),
          fill: FILLS[index % FILLS.length],
        })),
    [roles]
  );

  const total = data.reduce((sum, item) => sum + item.value, 0);
  const summary = data
    .map((item) => `${item.name}: ${new Intl.NumberFormat().format(item.value)} users`)
    .join(', ');

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>User Role Distribution</CardTitle>
        <CardDescription>Breakdown of user roles on the platform.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {loading ? (
          <div className="mx-auto h-64 w-full max-w-[320px] animate-pulse rounded-full bg-muted" />
        ) : data.length > 0 ? (
          <>
            <p className="sr-only">User role distribution by count. {summary}.</p>
            <ChartContainer
              config={chartConfig}
              className="mx-auto aspect-square h-full max-h-[320px] min-h-[240px] w-full"
              role="img"
              aria-label={`User role distribution: ${summary}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<ChartTooltipContent nameKey="name" />} />
                  <Pie
                    data={data}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    strokeWidth={5}
                  >
                    {data.map((entry) => (
                      <Cell key={`cell-${entry.name}`} fill={entry.fill} />
                    ))}
                    <Label
                      position="center"
                      value={new Intl.NumberFormat().format(total)}
                      fill="hsl(var(--foreground))"
                      fontSize={20}
                      fontWeight={600}
                    />
                  </Pie>
                  <Legend
                    content={({ payload }) => (
                      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-4">
                        {payload?.map((entry, index) => (
                          <li key={`item-${index}`} className="flex items-center gap-2 text-xs">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                            {entry.value} ({new Intl.NumberFormat().format(Number(entry.payload?.value ?? 0))})
                          </li>
                        ))}
                      </ul>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </ChartContainer>
          </>
        ) : (
          <ChartEmptyState message="No user role data available yet." />
        )}
      </CardContent>
    </Card>
  );
}
