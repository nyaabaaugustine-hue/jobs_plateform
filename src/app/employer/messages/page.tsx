'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type Conversation = {
  id: string;
  applicantName: string;
  lastMessage: string;
  lastMessageTime: string;
  unread: boolean;
};

export default function EmployerMessagesPage() {
  const pathname = usePathname();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await fetch('/api/messages', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });

      if (!response.ok) {
        setConversations([]);
        return;
      }

      const data = (await response.json()) as {
        conversations?: Array<{
          id: string;
          name: string;
          avatar: string;
          lastMessage: string;
          lastMessageTime: string;
          messages: { from: 'me' | 'them'; text: string }[];
        }>;
      };
      const next: Conversation[] = (data.conversations ?? []).map((conv) => {
        const lastMessage = conv.messages[conv.messages.length - 1];
        return {
          id: conv.id,
          applicantName: conv.name,
          lastMessage: conv.lastMessage,
          lastMessageTime: conv.lastMessageTime,
          unread: Boolean(lastMessage && lastMessage.from === 'them'),
        };
      });
      setConversations(next);
    } catch (error) {
      console.error('Failed to load messages:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  if (loading) {
    return <p>Loading messages...</p>;
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Messages</h2>
      </CardHeader>

      <CardContent>
        {conversations.length === 0 ? (
          <p>No messages yet. View applicants for your jobs to start messaging.</p>
        ) : (
          <div className="space-y-3">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => {
                  window.location.href = `/employer/applicants/${conv.id}`;
                }}
                className="p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <div className="flex items-start">
                  <div className="w-8 h-8 rounded flex-shrink-0 flex items-center justify-center text-sm font-medium bg-gray-200">
                    {conv.applicantName.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{conv.applicantName}</p>
                    <p className="text-xs text-gray-500 truncate">{conv.lastMessage}</p>
                  </div>
                  {conv.unread && (
                    <span className="ml-auto text-xs text-green-500 font-medium">New</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
