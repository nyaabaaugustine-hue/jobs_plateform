'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle, AlertTriangle, XCircle, Server, Cloud, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

type ApiStatus = 'Operational' | 'Degraded Performance' | 'Outage';

type ApiMetric = {
  name: string;
  status: ApiStatus;
  detail: string;
  responseTime: string;
};

type DbHealthResponse = {
  ok?: boolean;
  driver?: string;
  latencyMs?: number;
};

type ServicesStatusResponse = {
  ok?: boolean;
  services?: {
    postgres?: { configured: boolean; driver: string; database: string | null };
    auth?: { configured: boolean; usingBuiltInFallback?: boolean };
    objectStorage?: { configured: boolean; bucket: string | null };
    functions?: { configured: boolean };
    realtime?: { configured: boolean };
  };
};

const StatusBadge = ({ status }: { status: ApiStatus }) => {
  const statusConfig = {
    Operational: {
      icon: <CheckCircle className="h-4 w-4" />,
      color: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
      text: 'Operational',
    },
    'Degraded Performance': {
      icon: <AlertTriangle className="h-4 w-4" />,
      color: 'bg-yellow-500/10 text-amber-700 border-yellow-500/20',
      text: 'Unconfigured / Degraded',
    },
    Outage: {
      icon: <XCircle className="h-4 w-4" />,
      color: 'bg-destructive/10 text-destructive border-destructive/20',
      text: 'Outage',
    },
  };

  const config = statusConfig[status];
  return (
    <Badge variant="outline" className={cn('gap-2 font-medium', config.color)}>
      {config.icon}
      <span>{config.text}</span>
    </Badge>
  );
};

const ApiStatusTable = ({ apis }: { apis: ApiMetric[] }) => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Service</TableHead>
        <TableHead>Status</TableHead>
        <TableHead>Details</TableHead>
        <TableHead className="text-right">Latency</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {apis.map((api) => (
        <TableRow key={api.name}>
          <TableCell className="font-semibold">{api.name}</TableCell>
          <TableCell>
            <StatusBadge status={api.status} />
          </TableCell>
          <TableCell className="text-muted-foreground text-sm">{api.detail}</TableCell>
          <TableCell className="text-right font-mono text-muted-foreground">{api.responseTime}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export default function AdminApiStatusPage() {
  const [internalApis, setInternalApis] = useState<ApiMetric[]>([]);
  const [externalApis, setExternalApis] = useState<ApiMetric[]>([]);
  const [loading, setLoading] = useState(true);

  const checkStatus = useCallback(async () => {
    setLoading(true);
    const t0 = performance.now();
    try {
      const [dbRes, svcRes] = await Promise.all([
        fetch('/api/health/db', { cache: 'no-store' }),
        fetch('/api/services/status', { cache: 'no-store' }),
      ]);
      const dbData = (await dbRes.json().catch(() => ({}))) as DbHealthResponse;
      const svcData = (await svcRes.json().catch(() => ({}))) as ServicesStatusResponse;
      const roundTripMs = Math.round(performance.now() - t0);
      const services = svcData.services;

      setInternalApis([
        {
          name: 'Database Health Probe (/api/health/db)',
          status: dbRes.ok && dbData.ok ? 'Operational' : 'Outage',
          detail: dbData.driver ? `Driver: ${dbData.driver}` : 'Probe failed',
          responseTime: typeof dbData.latencyMs === 'number' ? `${dbData.latencyMs}ms` : `${roundTripMs}ms`,
        },
        {
          name: 'Service Registry (/api/services/status)',
          status: svcRes.ok && svcData.ok ? 'Operational' : 'Outage',
          detail: svcRes.ok ? 'Configuration check OK' : 'Unavailable',
          responseTime: `${roundTripMs}ms`,
        },
      ]);

      setExternalApis([
        {
          name: 'PostgreSQL / Neon Database',
          status: dbRes.ok && dbData.ok
            ? services?.postgres?.configured
              ? 'Operational'
              : 'Degraded Performance'
            : 'Outage',
          detail: services?.postgres?.configured
            ? `Managed Postgres (${services.postgres.database ?? 'connected'})`
            : 'Using local PGlite fallback',
          responseTime: typeof dbData.latencyMs === 'number' ? `${dbData.latencyMs}ms` : 'N/A',
        },
        {
          name: 'Neon Auth (Better Auth)',
          status: services?.auth?.configured
            ? services.auth.usingBuiltInFallback
              ? 'Degraded Performance'
              : 'Operational'
            : 'Outage',
          detail: services?.auth?.usingBuiltInFallback ? 'Using built-in fallback endpoints' : 'Env configured',
          responseTime: 'N/A',
        },
        {
          name: 'Neon Object Storage (S3)',
          status: services?.objectStorage?.configured ? 'Operational' : 'Degraded Performance',
          detail: services?.objectStorage?.configured
            ? `Bucket: ${services.objectStorage.bucket ?? 'configured'}`
            : 'AWS S3 env vars not set',
          responseTime: 'N/A',
        },
        {
          name: 'Neon Functions',
          status: services?.functions?.configured ? 'Operational' : 'Degraded Performance',
          detail: services?.functions?.configured ? 'Branch host configured' : 'Not configured',
          responseTime: 'N/A',
        },
        {
          name: 'Neon Realtime',
          status: services?.realtime?.configured ? 'Operational' : 'Degraded Performance',
          detail: services?.realtime?.configured ? 'Realtime URL & secret set' : 'Not configured',
          responseTime: 'N/A',
        },
      ]);
    } catch {
      setInternalApis([
        { name: 'Platform Health Probes', status: 'Outage', detail: 'Request failed', responseTime: 'N/A' },
      ]);
      setExternalApis([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  const allApis = [...internalApis, ...externalApis];
  const hasOutage = allApis.some((api) => api.status === 'Outage');
  const hasDegraded = allApis.some((api) => api.status === 'Degraded Performance');

  const overallStatus = hasOutage
    ? {
        title: 'Outage Detected',
        description: 'At least one required service probe failed.',
        icon: <XCircle className="h-8 w-8" />,
        color: 'bg-destructive/10 text-destructive',
      }
    : hasDegraded
      ? {
          title: 'Partial / Fallback Configuration',
          description: 'Core probes passed; some optional or external services are unconfigured or using fallbacks.',
          icon: <AlertTriangle className="h-8 w-8" />,
          color: 'bg-yellow-500/10 text-amber-700',
        }
      : {
          title: 'All Systems Operational',
          description: 'All probed endpoints and external services are configured and healthy.',
          icon: <CheckCircle className="h-8 w-8" />,
          color: 'bg-emerald-500/10 text-emerald-700',
        };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-3xl font-bold">API Status</h1>
          <p className="text-muted-foreground">Live health and configuration status of platform services.</p>
        </div>
        <Button variant="outline" onClick={() => void checkStatus()} disabled={loading}>
          <RefreshCw className={cn('mr-2 h-4 w-4', loading && 'animate-spin')} />
          Run Live Check
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className={cn('p-6 rounded-lg flex items-center gap-4', overallStatus.color)}>
            {overallStatus.icon}
            <div>
              <h3 className="font-bold text-lg">{loading ? 'Checking services...' : overallStatus.title}</h3>
              <p className="text-sm">{loading ? 'Querying /api/health/db and /api/services/status...' : overallStatus.description}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server /> Internal Probes
            </CardTitle>
            <CardDescription>Live endpoint checks from this Next.js runtime.</CardDescription>
          </CardHeader>
          <CardContent>
            <ApiStatusTable apis={internalApis} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cloud /> External & Managed Services
            </CardTitle>
            <CardDescription>Environment and connectivity readiness reported by the backend.</CardDescription>
          </CardHeader>
          <CardContent>
            <ApiStatusTable apis={externalApis} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
