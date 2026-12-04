'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { AUDIENCE_LABELS, broadcastAudiences } from '@/lib/broadcasts';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';
import { Loader2, Megaphone, Send } from 'lucide-react';

type Broadcast = {
  id: string;
  title: string;
  body: string;
  audience: string;
  recipientCount: number;
  emailQueued: number;
  createdAt: string;
};

/**
 * Admin compose + history for platform broadcasts. Sends via
 * POST /api/admin/broadcasts (admin-gated server-side; this page only carries
 * the caller's Neon Auth JWT like every other admin client page).
 */
export default function AdminBroadcastsPage() {
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<string>('all');
  const [email, setEmail] = useState(true);
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<Broadcast[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const getToken = useCallback(async () => {
    const client = (await getAuthClient()) as {
      getSession: (...args: unknown[]) => Promise<unknown>;
    };
    const token = await resolveNeonJwt(client);
    if (!token) throw new Error('Your sign-in session could not be verified.');
    return token;
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const token = await getToken();
      const response = await fetch('/api/admin/broadcasts?limit=20', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        items?: Broadcast[];
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load broadcasts.');
      setHistory(payload?.items ?? []);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Could not load broadcasts.');
    } finally {
      setHistoryLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const canSend = title.trim().length > 0 && body.trim().length > 0 && !sending;

  const handleSend = async () => {
    if (!canSend) return;
    const label = AUDIENCE_LABELS[audience as keyof typeof AUDIENCE_LABELS] ?? audience;
    const ok = window.confirm(
      `Send this message to ${label.toLowerCase()}? It will appear in their in-app inbox${email ? ' and be emailed' : ''}.`,
    );
    if (!ok) return;

    setSending(true);
    try {
      const token = await getToken();
      const response = await fetch('/api/admin/broadcasts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          audience,
          email,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        recipients?: number;
        emailQueued?: number;
        note?: string;
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not send the broadcast.');

      toast({
        title: 'Broadcast sent',
        description:
          (payload?.note ? `${payload.note} ` : '') +
          `${payload?.recipients ?? 0} recipient(s) notified, ${payload?.emailQueued ?? 0} email(s) queued.`,
      });
      setTitle('');
      setBody('');
      await loadHistory();
    } catch (error) {
      toast({
        title: 'Send failed',
        description: error instanceof Error ? error.message : 'Could not send the broadcast.',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Broadcasts"
        description="Send one message to every user, or to a single role."
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4" /> Compose
            </CardTitle>
            <CardDescription>
              Creates an in-app notification for each recipient and optionally queues an email
              through the notification outbox.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="space-y-2">
              <Label htmlFor="broadcast-title">Title</Label>
              <Input
                id="broadcast-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Scheduled maintenance this Saturday"
                maxLength={120}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="broadcast-body">Message</Label>
              <Textarea
                id="broadcast-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What should your users know?"
                rows={8}
                maxLength={5000}
              />
              <p className="text-right text-xs text-muted-foreground">{body.length}/5000 characters</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Audience</Label>
                <Select value={audience} onValueChange={setAudience}>
                  <SelectTrigger aria-label="Audience">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {broadcastAudiences.map((value) => (
                      <SelectItem key={value} value={value}>
                        {AUDIENCE_LABELS[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="broadcast-email">Also send email</Label>
                  <p className="text-xs text-muted-foreground">
                    Queued via the outbox; skipped if Resend is not configured.
                  </p>
                </div>
                <Switch id="broadcast-email" checked={email} onCheckedChange={setEmail} />
              </div>
            </div>

            <Button onClick={() => void handleSend()} disabled={!canSend} className="self-start">
              {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send broadcast
            </Button>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>History</CardTitle>
            <CardDescription>The last 20 broadcasts sent from this platform.</CardDescription>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <p className="text-sm text-muted-foreground">Loading history…</p>
            ) : historyError ? (
              <p className="text-sm text-destructive">{historyError}</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No broadcasts sent yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {history.map((item) => (
                  <li key={item.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-medium">{item.title}</p>
                      <Badge variant="outline" className="shrink-0">
                        {AUDIENCE_LABELS[item.audience as keyof typeof AUDIENCE_LABELS] ?? item.audience}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.body}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {item.recipientCount} recipient(s) · {item.emailQueued} email(s) ·{' '}
                      {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
