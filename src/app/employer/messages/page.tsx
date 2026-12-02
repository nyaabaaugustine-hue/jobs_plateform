'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { db, messages, applications, users } from '@/db';
import { eq, desc, sql } from 'drizzle-orm';

export default function EmployerMessagesPage() {
  const pathname = usePathname();
  const [conversations, setConversations] = useState<
    Array<{
      id: string;
      applicantName: string;
      lastMessage: string;
      lastMessageTime: Date;
      unread: boolean;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMessages() {
      try {
        // Get all messages (both sent and received)
        const allMessages = await db
          .select({
            id: messages.id,
            body: messages.body,
            createdAt: messages.createdAt,
            senderId: messages.senderId,
            recipientId: messages.recipientId,
          })
          .from(messages)
          .orderBy(desc(messages.createdAt))
          .limit(100);

        // Build conversation map by applicant/sender
        const applicantMap = new Map<string, {
          id: string;
          applicantName: string;
          lastMessage: string;
          lastMessageTime: Date;
          unread: boolean;
        }>();

        for (const msg of allMessages) {
          const senderId = msg.senderId;
          const recipientId = msg.recipientId;

          // Get user info for sender
          const [senderUser] = await db
            .select({ name: users.name })
            .from(users)
            .where(eq(users.id, senderId))
            .limit(1);

          // Get user info for recipient
          const [recipientUser] = await db
            .select({ name: users.name })
            .from(users)
            .where(eq(users.id, recipientId))
            .limit(1);

          // Determine which user is the "applicant" based on who is not the employer
          // For simplicity, we'll use the sender as the applicant when employer is recipient, and vice versa
          const applicantId = senderId; // simplified: use sender as applicant
          const applicant = applicantMap.get(applicantId);

          if (applicant) {
            if (msg.createdAt > applicant.lastMessageTime) {
              applicant.lastMessage = msg.body;
              applicant.lastMessageTime = msg.createdAt as Date;
              applicant.unread = msg.recipientId !== senderId; // unread if employer is recipient
            }
          } else {
            applicantMap.set(applicantId, {
              id: msg.id,
              applicantName: senderUser?.name || 'Unknown',
              lastMessage: msg.body,
              lastMessageTime: msg.createdAt as Date,
              unread: msg.recipientId !== senderId,
            });
          }
        }

        // Also process from the other perspective
        for (const msg of allMessages) {
          const senderId = msg.senderId;
          const recipientId = msg.recipientId;

          const [recipientUser] = await db
            .select({ name: users.name })
            .from(users)
            .where(eq(users.id, recipientId))
            .limit(1);

          if (recipientUser) {
            const applicant = applicantMap.get(recipientId);
            if (applicant) {
              if (msg.createdAt > applicant.lastMessageTime) {
                applicant.lastMessage = msg.body;
                applicant.lastMessageTime = msg.createdAt as Date;
                applicant.unread = msg.recipientId !== senderId;
              }
            } else {
              applicantMap.set(recipientId, {
                id: msg.id,
                applicantName: recipientUser.name,
                lastMessage: msg.body,
                lastMessageTime: msg.createdAt as Date,
                unread: msg.recipientId !== senderId,
              });
            }
          }
        }

        setConversations(Array.from(applicantMap.values()));
      } catch (error) {
        console.error('Failed to load messages:', error);
      } finally {
        setLoading(false);
      }
    }

    loadMessages();
  }, []);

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
                    {conv.applicantName.match(/[a-z]/gi)?.join('') || 'UA'}
                  </div>
                  <div className="ml-3 flex-1 min-w-0">
                    <p className="font-medium truncate">{conv.applicantName}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {conv.lastMessage}
                    </p>
                  </div>
                </div>
                {conv.unread && (
                  <span className="ml-auto text-xs text-green-500 font-medium">New</span>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}