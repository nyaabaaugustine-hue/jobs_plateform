'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Building2,
  CheckCheck,
  Inbox,
  RefreshCw,
} from 'lucide-react';

import { GmailIcon, WhatsAppIcon } from '@/components/brand-icons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchInput } from '@/components/shared/search-input';
import { useToast } from '@/hooks/use-toast';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

type Inquiry = {
  id: string;
  channel: 'email' | 'whatsapp';
  note: string | null;
  readAt: string | null;
  createdAt: string;
  candidate: {
    id: string;
    name: string;
    email: string;
    avatar: string | null;
    professionalTitle: string | null;
  } | null;
  job: {
    id: string;
    slug: string;
    title: string;
    location: string;
  };
  company: {
    id: string;
    name: string;
    logo: string;
  };
};

async function authToken(): Promise<string | null> {
  try {
    const client = (await getAuthClient()) as {
      getSession: (...args: unknown[]) => Promise<unknown>;
    };
    return await resolveNeonJwt(client);
  } catch {
    return null;
  }
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function InquiryInbox({ mode }: { mode: 'employer' | 'admin' }) {
  const { toast } = useToast();
  const [items, setItems] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [unreadFilter, setUnreadFilter] = useState<'all' | 'unread'>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | 'email' | 'whatsapp'>('all');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [busyId, setBusyId] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const loadInquiries = useCallback(async () => {
    setError('');
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
      const response = await fetch('/api/job-inquiries?scope=company', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = (await response.json().catch(() => null)) as
        | { items?: Inquiry[]; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? 'Your session has expired or does not have inbox access.'
            : data?.error ?? 'Could not load inquiries.',
        );
      }
      setItems(data?.items ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load inquiries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInquiries();
  }, [loadInquiries]);

  const companies = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) map.set(item.company.id, item.company.name);
    return [...map.entries()];
  }, [items]);

  const unreadCount = items.filter((item) => !item.readAt).length;
  const emailCount = items.filter((item) => item.channel === 'email').length;
  const whatsappCount = items.filter((item) => item.channel === 'whatsapp').length;

  const filtered = items.filter((item) => {
    if (unreadFilter === 'unread' && item.readAt) return false;
    if (channelFilter !== 'all' && item.channel !== channelFilter) return false;
    if (companyFilter !== 'all' && item.company.id !== companyFilter) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return [
      item.candidate?.name,
      item.candidate?.email,
      item.job.title,
      item.company.name,
      item.note,
    ]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(term));
  });

  const markRead = async (id: string) => {
    setBusyId(id);
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified.');
      const response = await fetch(`/api/job-inquiries/${id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ read: true }),
      });
      if (!response.ok) throw new Error('The server did not save this change.');
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      );
    } catch (markError) {
      toast({
        title: 'Could not mark as read',
        description: markError instanceof Error ? markError.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const markAllRead = async () => {
    const unread = items.filter((item) => !item.readAt);
    if (unread.length === 0) return;
    setMarkingAll(true);
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified.');
      const results = await Promise.all(
        unread.map((item) =>
          fetch(`/api/job-inquiries/${item.id}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ read: true }),
          }).then((response) => response.ok),
        ),
      );
      const succeeded = results.filter(Boolean).length;
      if (succeeded > 0) {
        setItems((current) =>
          current.map((item) =>
            !item.readAt && unread.some((entry) => entry.id === item.id)
              ? { ...item, readAt: new Date().toISOString() }
              : item,
          ),
        );
      }
      toast({
        title: succeeded === unread.length ? 'Inbox cleared' : 'Some inquiries were not updated',
        description: `${succeeded} of ${unread.length} marked as read.`,
        variant: succeeded === unread.length ? 'vibrant' : 'destructive',
      });
    } catch (markError) {
      toast({
        title: 'Could not mark inquiries as read',
        description: markError instanceof Error ? markError.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setUnreadFilter('all');
    setChannelFilter('all');
    setCompanyFilter('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-3xl font-bold">
            {mode === 'admin' ? 'Employer inquiries' : 'Candidate inquiries'}
          </h1>
          <p className="text-muted-foreground">
            {mode === 'admin'
              ? 'Every Email us and WhatsApp click from candidates, across all companies.'
              : 'Candidates who contacted your company from a job page.'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" onClick={() => void markAllRead()} disabled={markingAll}>
            {markingAll ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            Mark all read
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Unread', value: unreadCount, icon: <Inbox className="h-5 w-5 text-primary" aria-hidden="true" /> },
          { label: 'Email inquiries', value: emailCount, icon: <GmailIcon className="h-5 w-5 text-primary" aria-hidden="true" /> },
          { label: 'WhatsApp inquiries', value: whatsappCount, icon: <WhatsAppIcon className="h-5 w-5 text-whatsapp" aria-hidden="true" /> },
        ].map(({ label, value, icon }) => (
          <Card key={label}>
            <CardContent className="flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-[6%] bg-secondary">
                {icon}
              </span>
              <div>
                <p className="text-2xl font-bold leading-none">{value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Inquiries could not be loaded</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setLoading(true);
                void loadInquiries();
              }}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchInput
              placeholder="Search candidate, job, or company..."
              className="max-w-sm"
              aria-label="Search inquiries"
              value={search}
              onValueChange={setSearch}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Select value={unreadFilter} onValueChange={(value) => setUnreadFilter(value as 'all' | 'unread')}>
                <SelectTrigger className="w-[140px]" aria-label="Filter by read state">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All inquiries</SelectItem>
                  <SelectItem value="unread">Unread only</SelectItem>
                </SelectContent>
              </Select>
              <Select value={channelFilter} onValueChange={(value) => setChannelFilter(value as typeof channelFilter)}>
                <SelectTrigger className="w-[140px]" aria-label="Filter by channel">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All channels</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                </SelectContent>
              </Select>
              {mode === 'admin' && companies.length > 0 && (
                <Select value={companyFilter} onValueChange={setCompanyFilter}>
                  <SelectTrigger className="w-[190px]" aria-label="Filter by company">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All companies</SelectItem>
                    {companies.map(([id, name]) => (
                      <SelectItem key={id} value={id}>{name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              Loading inquiries…
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Inbox className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
              <div>
                <p className="font-semibold">No inquiries match these filters</p>
                <p className="text-sm text-muted-foreground">
                  {items.length === 0
                    ? 'When a candidate clicks Email us or Send WhatsApp message, it will appear here.'
                    : 'Try clearing the search or filters.'}
                </p>
              </div>
              {items.length > 0 && (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y">
              {filtered.map((item) => {
                const unread = !item.readAt;
                const isEmail = item.channel === 'email';
                return (
                  <li
                    key={item.id}
                    className={cn(
                      'flex flex-col gap-3 py-4 sm:flex-row sm:items-start',
                      unread && 'bg-primary/[0.03]',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-[6%]',
                        isEmail ? 'bg-primary/10 text-primary' : 'bg-whatsapp/10 text-whatsapp',
                      )}
                    >
                      {isEmail ? (
                        <GmailIcon className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <WhatsAppIcon className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{item.candidate?.name ?? 'Candidate'}</p>
                        {unread && (
                          <span className="h-2 w-2 rounded-full bg-primary" aria-label="Unread" />
                        )}
                        <Badge variant="secondary" className="capitalize">{item.channel}</Badge>
                        {item.candidate?.professionalTitle && (
                          <span className="text-xs text-muted-foreground">{item.candidate.professionalTitle}</span>
                        )}
                      </div>
                      {item.candidate?.email && (
                        <p className="text-sm text-muted-foreground">{item.candidate.email}</p>
                      )}
                      <p className="mt-1 text-sm">
                        Interested in{' '}
                        <Link
                          href={`/jobs/${item.job.slug || item.job.id}`}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          {item.job.title}
                        </Link>
                        {mode === 'admin' && (
                          <>
                            {' '}at{' '}
                            <Link
                              href={`/companies/${item.company.id}`}
                              className="font-medium text-foreground underline-offset-4 hover:underline"
                            >
                              {item.company.name}
                            </Link>
                          </>
                        )}
                      </p>
                      {item.note && (
                        <p className="mt-2 rounded-md bg-secondary/70 p-2 text-sm text-muted-foreground">
                          {item.note}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">{formatWhen(item.createdAt)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 sm:pl-3">
                      {unread ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void markRead(item.id)}
                          disabled={busyId === item.id}
                        >
                          {busyId === item.id ? (
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Mark read
                        </Button>
                      ) : (
                        <Badge variant="success">Read</Badge>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {!loading && filtered.length > 0 && (
            <p className="border-t pt-3 text-xs text-muted-foreground">
              Showing {filtered.length} of {items.length} inquiries
              {mode === 'admin' && (
                <>
                  {' '}across {companies.length} {companies.length === 1 ? 'company' : 'companies'}
                  <Building2 className="ml-1 inline h-3 w-3" aria-hidden="true" />
                </>
              )}
              .
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
