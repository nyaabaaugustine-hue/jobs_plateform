'use client';

import { useCallback, useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { AlertCircle, CheckCircle2, Loader2, MessageCircleQuestion, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';

type TicketStatus = 'open' | 'pending' | 'resolved' | 'closed';
type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

type SupportTicket = {
  id: string;
  subject: string;
  message: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar: string;
    role: string;
  };
};

const TicketTimestamp = ({ date }: { date: string }) => {
  const [timestamp, setTimestamp] = useState('');
  useEffect(() => {
    setTimestamp(formatDistanceToNow(new Date(date), { addSuffix: true }));
  }, [date]);

  if (!timestamp) return <p className="text-xs text-muted-foreground shrink-0">&nbsp;</p>;
  return <p className="text-xs text-muted-foreground shrink-0">{timestamp}</p>;
};

export default function AdminSupportPage() {
  const { toast } = useToast();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch('/api/admin/support', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        items?: SupportTicket[];
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load support tickets.');

      const items = payload?.items ?? [];
      setTickets(items);
      if (items.length > 0) setSelectedId((curr) => curr ?? items[0].id);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load support tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const filteredTickets = tickets.filter(
    (t) =>
      t.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.user.email.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const selectedTicket =
    filteredTickets.find((t) => t.id === selectedId) ?? filteredTickets[0] ?? null;

  const updateTicket = async (
    ticketId: string,
    patch: { status?: TicketStatus; priority?: TicketPriority },
  ) => {
    setUpdating(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/admin/support/${ticketId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patch),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not update ticket.');

      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t)),
      );
      toast({
        title: 'Ticket updated',
        description: 'Support ticket changes have been saved.',
        variant: 'vibrant',
      });
    } catch (error) {
      toast({
        title: 'Update failed',
        description: error instanceof Error ? error.message : 'Could not update ticket.',
        variant: 'destructive',
      });
    } finally {
      setUpdating(false);
    }
  };

  const getPriorityBadgeClass = (priority: TicketPriority) => {
    switch (priority) {
      case 'urgent':
      case 'high':
        return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'normal':
        return 'bg-yellow-500/10 text-amber-700 border-yellow-500/20';
      default:
        return 'bg-blue-500/10 text-blue-800 border-blue-500/20';
    }
  };

  const getStatusBadgeClass = (status: TicketStatus) => {
    switch (status) {
      case 'open':
        return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20';
      case 'pending':
        return 'bg-purple-500/10 text-purple-800 border-purple-500/20';
      default:
        return 'bg-secondary text-secondary-foreground';
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Support Center"
        description="Manage and resolve live support tickets from Postgres."
      />

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Support queue unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => void loadTickets()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading support tickets...</span>
        </div>
      ) : (
        <Card className="flex h-[calc(100svh-15rem)] min-h-[420px] flex-col">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 flex-1 h-full overflow-hidden">
            <div className="md:col-span-1 border-r flex flex-col h-full">
              <div className="p-4 border-b">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search tickets..."
                    className="pl-10"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
              <ScrollArea className="flex-1">
                {filteredTickets.length === 0 ? (
                  <p className="p-6 text-sm text-center text-muted-foreground">No support tickets found.</p>
                ) : (
                  filteredTickets.map((ticket) => {
                    const avatar = PlaceHolderImages.find((p) => p.id === ticket.user.avatar);
                    return (
                      <button
                        key={ticket.id}
                        onClick={() => setSelectedId(ticket.id)}
                        className={cn(
                          'w-full text-left p-4 flex items-start gap-3 hover:bg-muted/50 transition-colors border-b',
                          selectedTicket?.id === ticket.id && 'bg-secondary',
                        )}
                      >
                        <Avatar className="h-10 w-10 mt-1">
                          {avatar && <AvatarImage src={avatar.imageUrl} />}
                          <AvatarFallback>{ticket.user.name[0] ?? 'U'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 overflow-hidden">
                          <div className="flex justify-between items-center gap-2">
                            <p className="font-semibold truncate">{ticket.subject}</p>
                            <TicketTimestamp date={ticket.createdAt} />
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{ticket.user.name}</p>
                          <div className="flex gap-2 mt-2">
                            <Badge variant="outline" className={cn('text-xs capitalize', getStatusBadgeClass(ticket.status))}>
                              {ticket.status}
                            </Badge>
                            <Badge variant="outline" className={cn('text-xs capitalize', getPriorityBadgeClass(ticket.priority))}>
                              {ticket.priority}
                            </Badge>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </ScrollArea>
            </div>

            <div className="md:col-span-2 lg:col-span-3 flex flex-col h-full">
              {selectedTicket ? (
                <>
                  <CardHeader className="flex-row items-center justify-between border-b p-4 gap-4 flex-wrap">
                    <div>
                      <CardTitle className="text-lg">{selectedTicket.subject}</CardTitle>
                      <CardDescription>
                        From {selectedTicket.user.name} {selectedTicket.user.email ? `(${selectedTicket.user.email})` : ''}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        value={selectedTicket.status}
                        onValueChange={(value) => void updateTicket(selectedTicket.id, { status: value as TicketStatus })}
                        disabled={updating}
                      >
                        <SelectTrigger className="w-[140px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="closed">Closed</SelectItem>
                        </SelectContent>
                      </Select>
                      {selectedTicket.status !== 'resolved' && (
                        <Button
                          size="sm"
                          onClick={() => void updateTicket(selectedTicket.id, { status: 'resolved' })}
                          disabled={updating}
                        >
                          <CheckCircle2 className="mr-2 h-4 w-4" /> Mark Resolved
                        </Button>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1 p-6 space-y-4 overflow-auto">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className={cn('capitalize', getStatusBadgeClass(selectedTicket.status))}>
                        Status: {selectedTicket.status}
                      </Badge>
                      <Badge variant="outline" className={cn('capitalize', getPriorityBadgeClass(selectedTicket.priority))}>
                        Priority: {selectedTicket.priority}
                      </Badge>
                    </div>
                    <Separator />
                    <div className="rounded-lg border bg-muted/30 p-4 text-sm whitespace-pre-wrap leading-relaxed">
                      {selectedTicket.message}
                    </div>
                  </CardContent>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-8">
                  <MessageCircleQuestion className="h-16 w-16 mb-4" />
                  <h3 className="text-xl font-semibold">No ticket selected</h3>
                  <p>Select a support ticket from the list to inspect and update its status.</p>
                </div>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
