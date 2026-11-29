'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Server, Zap, Database, HardDrive, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import SectionHeader from '@/components/shared/section-header';
import { cn } from '@/lib/utils';

type HealthPayload = {
  ok?: boolean;
  driver?: string;
  latencyMs?: number;
};

type ServicesPayload = {
  ok?: boolean;
  services?: {
    postgres?: { configured: boolean; driver: string };
    auth?: { configured: boolean };
    objectStorage?: { configured: boolean };
    realtime?: { configured: boolean };
  };
};

type MetricItem = {
  name: string;
  value: string;
  status: 'Operational' | 'Degraded' | 'Unconfigured' | 'Checking';
  icon: React.ReactNode;
};

export default function SystemHealth() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [services, setServices] = useState<ServicesPayload['services'] | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const [healthRes, servicesRes] = await Promise.all([
        fetch('/api/health/db', { cache: 'no-store' }),
        fetch('/api/services/status', { cache: 'no-store' }),
      ]);
      const healthData = (await healthRes.json().catch(() => ({}))) as HealthPayload;
      const servicesData = (await servicesRes.json().catch(() => ({}))) as ServicesPayload;
      setHealth({ ...healthData, ok: healthRes.ok && Boolean(healthData.ok) });
      setServices(servicesData.services ?? null);
    } catch {
      setHealth({ ok: false });
      setServices(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const metrics: MetricItem[] = [
    {
      name: 'DB Probe Latency',
      value: loading
        ? '...'
        : health?.ok && typeof health.latencyMs === 'number'
          ? `${health.latencyMs}ms`
          : 'Unavailable',
      status: loading ? 'Checking' : health?.ok ? 'Operational' : 'Degraded',
      icon: <Zap />,
    },
    {
      name: 'Database Driver',
      value: loading ? '...' : (health?.driver ?? services?.postgres?.driver ?? 'unknown').toUpperCase(),
      status: loading ? 'Checking' : health?.ok ? 'Operational' : 'Degraded',
      icon: <Database />,
    },
    {
      name: 'Neon Auth',
      value: loading ? '...' : services?.auth?.configured ? 'Ready' : 'Pending',
      status: loading ? 'Checking' : services?.auth?.configured ? 'Operational' : 'Unconfigured',
      icon: <Server />,
    },
    {
      name: 'Object Storage',
      value: loading ? '...' : services?.objectStorage?.configured ? 'Configured' : 'Not set',
      status: loading ? 'Checking' : services?.objectStorage?.configured ? 'Operational' : 'Unconfigured',
      icon: <HardDrive />,
    },
  ];

  const getStatusColor = (status: MetricItem['status']) => {
    switch (status) {
      case 'Operational':
        return 'bg-green-500/10 text-green-800 border-green-500/20';
      case 'Degraded':
        return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'Unconfigured':
        return 'bg-yellow-500/10 text-amber-700 border-yellow-500/20';
      default:
        return 'bg-secondary';
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <SectionHeader
          title="System Health & Performance"
          subtitle="Live probes from platform health and service configuration endpoints."
          isCentered={false}
          className="mb-0"
        />
        <Button variant="outline" size="sm" onClick={() => void loadMetrics()} disabled={loading}>
          <RefreshCw className={cn('mr-2 h-4 w-4', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric) => (
          <Card key={metric.name}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{metric.name}</CardTitle>
              <div className="text-muted-foreground">{metric.icon}</div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{metric.value}</p>
              <Badge variant="outline" className={cn('mt-2 text-xs', getStatusColor(metric.status))}>
                {metric.status}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
