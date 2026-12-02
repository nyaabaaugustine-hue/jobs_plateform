'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type Conversation = {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastMessageTime: string;
  messages: { from: 'me' | 'them'; text: string }[];
};

export default function DashboardMessagesPage() {
  const pathname = usePathname();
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
  }, [loadMessages, pathname]);

  if (loading) {
    return <p>Loading messages...</p>;
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <h2 className="text-lg font-medium">Messages</h2>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-destructive">{error}</p>
          <Button className="mt-3" onClick={() => void loadMessages()}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Messages</h2>
      </CardHeader>

      <CardContent>
        {conversations.length === 0 ? (
          <p>No messages yet. Start a conversation by sending a message.</p>
        ) : (
          <div className="space-y-3">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => {
                  window.location.href = `/dashboard/messages/${conv.id}`;
                }}
                className="p-3 border rounded hover:bg-gray-50 cursor-pointer"
              >
                <div className="flex items-start">
                  <div className="w-8 h-8 rounded flex-shrink-0 flex items-center justify-center text-sm font-medium bg-gray-200">
                    {conv.name.match(/[a-z]/gi)?.join('') || 'US'}
                  </div>
                  <div className="ml-3 flex-1 min-w-0">
                    <p className="font-medium truncate">{conv.name}</p>
                    <p className="text-xs text-gray-500 truncate">{conv.lastMessage}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
