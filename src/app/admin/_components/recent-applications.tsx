'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

import { RecentCustomersTable } from './recent-table/table';
import type { RecentRow } from './recent-table/schema';

type ApiRow = {
  id: string;
  name: string;
  email: string;
  plan: string;
  status: RecentRow['status'];
  billing: RecentRow['billing'];
  joined: string;
};

function exportCsv(rows: RecentRow[]) {
  const header = ['ID', 'Candidate', 'Email', 'Role', 'Status', 'Billing', 'Applied'];
  const body = rows.map((row) =>
    [row.id, row.name, row.email, row.plan, row.status, row.billing, row.joined]
      .map((value) => `"${String(value).replaceAll('"', '""')}"`)
      .join(',')
  );
  const blob = new Blob([[header.join(','), ...body].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `applications-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function RecentApplicationsSection() {
  const [rows, setRows] = useState<RecentRow[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('No token');
        const res = await fetch('/api/admin/applications/recent?limit=60', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Failed');
        const json = (await res.json()) as { items: ApiRow[]; total: number };
        if (!cancelled) {
          setRows((json.items ?? []) as RecentRow[]);
          setTotal(json.total ?? (json.items?.length ?? 0));
        }
      } catch {
        if (!cancelled) {
          setRows([]);
          setTotal(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Card className="gap-4 rounded-xl border-0 bg-card py-4 text-sm shadow-none ring-1 ring-foreground/10">
      <CardHeader className="gap-1 p-4 pb-0">
        <CardTitle className="text-base font-medium leading-none">
          {loading ? '—' : total.toLocaleString()} Applications
        </CardTitle>
        <CardDescription>Recent applications with candidate, status, and activity.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={() => exportCsv(rows)} disabled={!rows.length}>
            <Download />
            Export
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="p-4 pt-0">
        {loading ? (
          <div className="h-96 w-full animate-pulse rounded-lg bg-muted" />
        ) : (
          <RecentCustomersTable data={rows} />
        )}
      </CardContent>
    </Card>
  );
}
