'use client';

import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { initials } from '@/lib/utils';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';

type Conversation = {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastMessageTime: string;
};

export default function DashboardMessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) {
        setError('Your sign-in session could not be verified. Sign in again or retry.');
        return;
      }

      const response = await fetch('/api/messages', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? 'We could not load your messages. Please try again.');
        return;
      }

      const data = (await response.json()) as { conversations?: Conversation[] };
      setConversations(data.conversations ?? []);
    } catch (err) {
      console.error('Failed to load messages:', err);
      setError('We could not load your messages. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <DashboardPageHeader title="Messages" description="Conversations with employers and candidates." />
        <p className="text-sm text-muted-foreground">Loading messages...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <DashboardPageHeader title="Messages" description="Conversations with employers and candidates." />
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-destructive">{error}</p>
            <Button className="mt-3" onClick={() => void loadMessages()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Messages"
        description="Conversations with employers and candidates."
      />
      <Card>
        <CardContent>
        {conversations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet. Start a conversation by sending a message.</p>
        ) : (
          <div className="space-y-2">
            {conversations.map((conv) => (
              <Link
                key={conv.id}
                href={`/dashboard/messages/${conv.id}`}
                className="flex items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-secondary/50"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-semibold text-secondary-foreground">
                  {initials(conv.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{conv.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{conv.lastMessage}</p>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">{conv.lastMessageTime}</span>
              </Link>
            ))}
          </div>
        )}
        </CardContent>
      </Card>
    </div>
  );
}
