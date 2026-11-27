'use client';

import { Pie, PieChart, ResponsiveContainer, Tooltip, Legend, Cell, Label } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart';
import { ChartEmptyState } from '@/components/shared/chart-empty-state';

const sourceChartData = [
    { source: 'Direct', value: 150, fill: 'var(--color-direct)' },
    { source: 'LinkedIn', value: 120, fill: 'var(--color-linkedin)' },
    { source: 'Referrals', value: 95, fill: 'var(--color-referrals)' },
    { source: 'Job Board', value: 87, fill: 'var(--color-jobboard)' },
    { source: 'Other', value: 30, fill: 'var(--color-other)' },
];

const sourceChartConfig = {
    value: { label: 'Applicants' },
    direct: { label: 'Direct', color: 'hsl(var(--primary))' },
    linkedin: { label: 'LinkedIn', color: 'hsl(var(--accent))' },
    referrals: { label: 'Referrals', color: 'hsl(var(--chart-3))' },
    jobboard: { label: 'Job Board', color: 'hsl(var(--chart-4))' },
    other: { label: 'Other', color: 'hsl(var(--chart-5))' },
};

export default function ApplicantSourceChart() {
    const hasData = sourceChartData.length > 0;
    const total = sourceChartData.reduce((sum, item) => sum + item.value, 0);
    const summary = sourceChartData
      .map((item) => `${item.source}: ${item.value} applicants`)
      .join(', ');

    return (
        <Card className="h-full flex flex-col">
            <CardHeader>
                <CardTitle>Applicant Sources</CardTitle>
                <CardDescription>Where your candidates are coming from.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 pb-0">
            {hasData ? (
              <>
                <p className="sr-only">Applicant sources by count. {summary}.</p>
                <ChartContainer
                  config={sourceChartConfig}
                  className="mx-auto aspect-square max-h-[350px] min-h-[260px] w-full"
                  role="img"
                  aria-label={`Applicant sources: ${summary}`}
                >
                    <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Tooltip content={<ChartTooltipContent nameKey="source" hideLabel />} />
                        <Pie data={sourceChartData} dataKey="value" nameKey="source" cx="50%" cy="50%" outerRadius={100} innerRadius={60} strokeWidth={5}>
                        {sourceChartData.map((entry) => (<Cell key={`cell-${entry.source}`} fill={entry.fill} />))}
                        <Label position="center" value={new Intl.NumberFormat().format(total)} fill="hsl(var(--foreground))" fontSize={22} fontWeight={600} />
                        </Pie>
                        <Legend content={({ payload }) => (
                        <ul className="flex flex-wrap gap-x-4 gap-y-1 justify-center pt-4">
                            {payload?.map((entry: any, index: number) => (
                            <li key={`item-${index}`} className="flex items-center gap-2 text-xs">
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                                {entry.payload.source} ({entry.payload.value})
                            </li>
                            ))}
                        </ul>
                        )} />
                    </PieChart>
                    </ResponsiveContainer>
                </ChartContainer>
              </>
            ) : (
              <ChartEmptyState message="No applicant source data available yet." />
            )}
            </CardContent>
        </Card>
    )
};
