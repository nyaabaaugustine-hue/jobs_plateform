'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Search, SendHorizonal } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

type Message = { from: 'me' | 'them'; text: string };

type Conversation = {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastMessageTime: string;
  messages: Message[];
};

export default function EmployerMessagesPage() {
  const { toast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified. Please sign in again.');

      const response = await fetch('/api/messages', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error('Your session has expired. Please sign in again.');
        }
        throw new Error('Messages could not be loaded. Please try again.');
      }
      const data = await response.json();
      const items: Conversation[] = data.conversations ?? [];
      setConversations(items);
      setSelectedId((current) => current ?? items[0]?.id ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const selectedConversation = conversations.find((conversation) => conversation.id === selectedId);

  const handleSendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = messageText.trim();
    if (!text || !selectedConversation) return;

    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ recipientId: selectedConversation.id, body: text }),
      });
      if (!response.ok) throw new Error('Send failed');

      const newMessage: Message = { from: 'me', text };
      const update = (conversation: Conversation): Conversation =>
        conversation.id === selectedConversation.id
          ? {
              ...conversation,
              messages: [...conversation.messages, newMessage],
              lastMessage: text,
              lastMessageTime: 'now',
            }
          : conversation;
      setConversations((previous) => previous.map(update));
      setMessageText('');
      toast({ title: 'Message Sent', variant: 'vibrant' });
    } catch {
      toast({
        title: 'Message not sent',
        description: 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const visibleConversations = conversations.filter((conversation) =>
    conversation.name.toLowerCase().includes(search.toLowerCase()),
  );

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Messages</h1>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Messages unavailable</AlertTitle>
          <AlertDescription className="flex items-center gap-3">
            {error}
            <Button variant="outline" size="sm" onClick={() => void loadConversations()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Messages</h1>
        <p className="text-muted-foreground">Communicate with applicants and your team.</p>
      </div>
      <Card className="grid min-h-[600px] flex-1 grid-cols-1 overflow-hidden md:grid-cols-3 lg:grid-cols-4">
        <div className="col-span-1 flex flex-col border-r">
          <div className="border-b p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search messages..."
                className="pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
          <ScrollArea className="flex-1">
            {loading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex gap-3 border-b p-4">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))
            ) : visibleConversations.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No conversations yet. Messages from applicants will appear here.
              </p>
            ) : (
              visibleConversations.map((conversation) => {
                const avatar = PlaceHolderImages.find((image) => image.id === conversation.avatar);
                return (
                  <button
                    key={conversation.id}
                    onClick={() => setSelectedId(conversation.id)}
                    className={cn(
                      'flex w-full gap-3 border-b p-4 text-left transition-colors hover:bg-secondary',
                      selectedId === conversation.id && 'bg-secondary',
                    )}
                  >
                    <Avatar>
                      {avatar && <AvatarImage src={avatar.imageUrl} alt={conversation.name} />}
                      <AvatarFallback>
                        {conversation.name.split(' ').map((name) => name[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold">{conversation.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {conversation.lastMessageTime}
                        </p>
                      </div>
                      <p className="truncate text-sm text-muted-foreground">
                        {conversation.lastMessage}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </ScrollArea>
        </div>

        <div className="col-span-1 flex flex-col md:col-span-2 lg:col-span-3">
          {selectedConversation ? (
            <>
              <div className="flex items-center gap-3 border-b p-4">
                <Avatar>
                  {(() => {
                    const avatar = PlaceHolderImages.find(
                      (image) => image.id === selectedConversation.avatar,
                    );
                    return avatar ? (
                      <AvatarImage src={avatar.imageUrl} alt={selectedConversation.name} />
                    ) : null;
                  })()}
                  <AvatarFallback>
                    {selectedConversation.name.split(' ').map((name) => name[0]).join('')}
                  </AvatarFallback>
                </Avatar>
                <p className="font-semibold">{selectedConversation.name}</p>
              </div>
              <ScrollArea className="flex-1 bg-secondary p-6">
                <div className="space-y-4">
                  {selectedConversation.messages.map((message, index) => (
                    <div
                      key={index}
                      className={cn('flex', message.from === 'me' ? 'justify-end' : 'justify-start')}
                    >
                      <div
                        className={cn(
                          'max-w-xs rounded-xl px-4 py-3 text-sm md:max-w-md lg:max-w-lg',
                          message.from === 'me'
                            ? 'rounded-br-none bg-emerald-200 text-foreground dark:bg-emerald-800'
                            : 'rounded-bl-none border bg-card',
                        )}
                      >
                        {message.text}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <div className="border-t p-4">
                <form onSubmit={handleSendMessage} className="flex items-center gap-4">
                  <Input
                    placeholder="Type a message..."
                    className="flex-1"
                    value={messageText}
                    onChange={(event) => setMessageText(event.target.value)}
                  />
                  <Button type="submit" disabled={!messageText.trim()}>
                    <SendHorizonal className="mr-2" /> Send
                  </Button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-muted-foreground">
              <p>Select a conversation to start messaging.</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
