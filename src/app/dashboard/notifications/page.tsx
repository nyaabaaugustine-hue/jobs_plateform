'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';
import { BellRing, CheckCheck, Loader2 } from 'lucide-react';

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

/**
 * The signed-in user's notification inbox — reads GET /api/notifications and
 * marks rows read via PATCH. Every request is scoped to the caller by the
 * server; this page never sends another user's ids.
 */
export default function DashboardNotificationsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [marking, setMarking] = useState(false);

  const getToken = useCallback(async () => {
    const client = (await getAuthClient()) as {
      getSession: (...args: unknown[]) => Promise<unknown>;
    };
    const token = await resolveNeonJwt(client);
    if (!token) throw new Error('Your sign-in session could not be verified.');
    return token;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const token = await getToken();
      const response = await fetch('/api/notifications?limit=50', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        items?: Notification[];
        unread?: number;
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load notifications.');
      setItems(payload?.items ?? []);
      setUnread(payload?.unread ?? 0);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = async () => {
    if (unread === 0 || marking) return;
    setMarking(true);
    try {
      const token = await getToken();
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ all: true }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not update notifications.');
      setItems((current) =>
        current.map((item) => (item.readAt ? item : { ...item, readAt: new Date().toISOString() })),
      );
      setUnread(0);
    } catch (error) {
      toast({
        title: 'Could not update',
        description: error instanceof Error ? error.message : 'Try again shortly.',
        variant: 'destructive',
      });
    } finally {
      setMarking(false);
    }
  };

  const openNotification = async (item: Notification) => {
    if (item.readAt) return;
    try {
      const token = await getToken();
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ids: [item.id] }),
      });
      setItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row)),
      );
      setUnread((count) => Math.max(0, count - 1));
    } catch {
      // Best-effort: the inbox still opens even if the read receipt failed.
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Notifications"
        description="Updates about your applications, messages and platform announcements."
        actions={
          <Button
            variant="outline"
            onClick={() => void markAllRead()}
            disabled={unread === 0 || marking}
          >
            {marking ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCheck className="mr-2 h-4 w-4" />
            )}
            Mark all read
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="h-4 w-4" /> Inbox
            {unread > 0 ? <Badge>{unread} new</Badge> : null}
          </CardTitle>
          <CardDescription>Your most recent notifications, newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading notifications…
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-destructive">{loadError}</p>
              <Button variant="outline" onClick={() => void load()}>
                Try again
              </Button>
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No notifications yet. You&apos;ll hear about application updates and platform
              announcements here.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((item) => {
                const inner = (
                  <span className="flex w-full items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={
                        item.readAt
                          ? 'mt-2 h-2 w-2 shrink-0 rounded-full bg-transparent'
                          : 'mt-2 h-2 w-2 shrink-0 rounded-full bg-primary'
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={item.readAt ? 'text-sm' : 'text-sm font-semibold'}>
                          {item.title}
                        </span>
                        {!item.readAt ? <Badge variant="secondary">New</Badge> : null}
                      </span>
                      {item.body ? (
                        <span className="mt-0.5 block whitespace-pre-line text-sm text-muted-foreground">
                          {item.body}
                        </span>
                      ) : null}
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                      </span>
                    </span>
                  </span>
                );

                return (
                  <li key={item.id}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        onClick={() => void openNotification(item)}
                        className="flex rounded-lg border border-border p-3 transition-colors hover:bg-secondary/50"
                      >
                        {inner}
                      </Link>
                    ) : (
                      <div className="flex rounded-lg border border-border p-3">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
