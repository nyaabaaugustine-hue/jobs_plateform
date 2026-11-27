'use client';

import { Pie, PieChart, ResponsiveContainer, Tooltip, Legend, Cell, Label } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart';
import { ChartEmptyState } from '@/components/shared/chart-empty-state';

const data = [
  { name: 'Employers', value: 400, fill: 'var(--color-employers)' },
  { name: 'Job Seekers', value: 2434, fill: 'var(--color-seekers)' },
  { name: 'Admins', value: 5, fill: 'var(--color-admins)' },
];

const chartConfig = {
  users: {
    label: 'Users',
  },
  employers: {
    label: 'Employers',
    color: 'hsl(var(--primary))',
  },
  seekers: {
    label: 'Job Seekers',
    color: 'hsl(var(--accent))',
  },
  admins: {
    label: 'Admins',
    color: 'hsl(var(--chart-3))',
  },
};

export default function UserDistributionChart() {
  const hasData = data.length > 0;
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const summary = data
    .map((item) => `${item.name}: ${new Intl.NumberFormat().format(item.value)} users`)
    .join(', ');

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle>User Role Distribution</CardTitle>
        <CardDescription>Breakdown of user roles on the platform.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {hasData ? (
          <>
            <p className="sr-only">User role distribution by count. {summary}.</p>
            <ChartContainer
              config={chartConfig}
              className="mx-auto aspect-square max-h-[300px] min-h-[240px] w-full"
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
                     <Label position="center" value={new Intl.NumberFormat().format(total)} fill="hsl(var(--foreground))" fontSize={20} fontWeight={600} />
                  </Pie>
                  <Legend
                    content={({ payload }) => {
                      return (
                        <ul className="flex flex-wrap gap-x-4 gap-y-1 justify-center pt-4">
                          {payload?.map((entry, index) => (
                            <li key={`item-${index}`} className="flex items-center gap-2 text-xs">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                              {entry.value} ({new Intl.NumberFormat().format(Number(entry.payload?.value ?? 0))})
                            </li>
                          ))}
                        </ul>
                      )
                    }}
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
