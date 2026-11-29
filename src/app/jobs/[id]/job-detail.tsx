'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { findLegacyDemoJob } from '@/lib/legacy-demo-jobs';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Briefcase, CheckCircle2, Clock, Wallet, MapPin, Zap, Send } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import type { Job } from '@/lib/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import SocialShareButtons from '@/components/shared/social-share-buttons';
import ClientSideDate from '@/components/shared/client-side-date';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { homePathForRole, isEmployerRole } from '@/lib/role-home';
import { useFloatingBottomSurface } from '@/lib/floating-bottom';
import { FormError } from '@/components/shared/form-error';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';

interface JobDetailPageProps {
  params: { id: string };
}

async function authToken(): Promise<string | null> {
  try {
    const client = await getAuthClient();
    return await resolveNeonJwt(client as { getSession: (...args: unknown[]) => Promise<unknown> });
  } catch {
    return null;
  }
}

/**
 * Job detail.
 *
 * Source of truth is Neon Postgres (`GET /api/jobs/:id`, which resolves a UUID
 * or slug). The bundled demo catalogue is only used as a fallback for legacy
 * `/jobs/job-1` links; those listings cannot be applied to because they have no
 * database row.
 */
export default function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = params;
  const router = useRouter();
  const { toast } = useToast();
  const { user, role, isUserLoading } = useNeonAuth();
  const applyBarRef = useFloatingBottomSurface<HTMLDivElement>();

  const [job, setJob] = useState<Job | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoListing, setIsDemoListing] = useState(false);

  const [isApplied, setIsApplied] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [backHref, setBackHref] = useState('/jobs');
  const [relatedJobs, setRelatedJobs] = useState<Job[]>([]);

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem('chapel-hill-jobs-return-url');
      if (stored && stored.startsWith(window.location.origin)) setBackHref(stored);
    } catch {
      // Storage may be disabled; keep the /jobs fallback.
    }
  }, []);
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`, {
          cache: 'no-store',
        });
        if (response.ok) {
          const data = (await response.json()) as { item?: Job };
          if (!cancelled && data.item) {
            setJob(data.item);
            setIsDemoListing(false);
            return;
          }
        }

        // Legacy demo link: fall back to the static catalogue, not to local storage.
        const fallback = findLegacyDemoJob(id);
        if (!cancelled) {
          setJob(fallback ?? null);
          setIsDemoListing(Boolean(fallback));
        }
      } catch {
        if (!cancelled) {
          const fallback = findLegacyDemoJob(id);
          setJob(fallback ?? null);
          setIsDemoListing(Boolean(fallback));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const refreshApplicationState = useCallback(async () => {
    if (!job) return;
    const token = await authToken();
    if (!token) return;

    try {
      const response = await fetch('/api/applications', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) return;
      const data = (await response.json()) as { items?: { jobId: string }[] };
      setIsApplied(Boolean(data.items?.some((item) => item.jobId === job.id)));
    } catch {
      // Leave the previous state in place; the POST path re-checks server-side.
    }
  }, [job]);

  useEffect(() => {
    void refreshApplicationState();
  }, [refreshApplicationState]);

  // "More from this company" rail. Best-effort: a failure here must never
  // block the listing itself from rendering.
  useEffect(() => {
    if (!job || isDemoListing) {
      setRelatedJobs([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(
          `/api/jobs?company=${encodeURIComponent(job.company.id)}&exclude=${encodeURIComponent(job.id)}&limit=3`,
          { cache: 'no-store' },
        );
        if (!response.ok) return;
        const data = (await response.json()) as { items?: Job[] };
        if (!cancelled) setRelatedJobs(data.items ?? []);
      } catch {
        // Non-critical rail; leave it empty on failure.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [job, isDemoListing]);

  const handleApplyClick = () => {
    // Industry-standard gate: authenticate first, then only job seekers apply.
    if (isUserLoading) return;
    if (!user) {
      toast({
        title: 'Sign in required',
        description: 'Create an account or sign in to apply for this role.',
        variant: 'destructive',
      });
      router.push(`/login?next=${encodeURIComponent(`/jobs/${id}`)}`);
      return;
    }
    if (isEmployerRole(role)) {
      toast({
        title: 'Job seeker account required',
        description: 'Employer accounts cannot apply to jobs. Taking you to your dashboard.',
      });
      router.push(homePathForRole(role));
      return;
    }
    setIsDialogOpen(true);
  };

  const handleApply = async () => {
    if (!job || isSubmitting) return;
    setApplyError('');
    setIsSubmitting(true);

    const token = await authToken();
    if (!token) {
      setIsSubmitting(false);
      setApplyError('Sign in to apply for this role.');
      toast({
        title: 'Sign in required',
        description: 'Create an account or sign in to apply for this role.',
        variant: 'destructive',
      });
      router.push(`/login?next=/jobs/${id}`);
      return;
    }

    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ jobId: job.id, coverLetter }),
      });

      if (response.status === 409) {
        setIsApplied(true);
        setIsDialogOpen(false);
        toast({
          title: 'Already applied',
          description: 'You already have an application for this role.',
        });
        return;
      }

      if (response.status === 401) {
        setApplyError('Your session expired. Sign in again to apply.');
        toast({
          title: 'Session expired',
          description: 'Please sign in again to apply.',
          variant: 'destructive',
        });
        router.push(`/login?next=/jobs/${id}`);
        return;
      }

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? 'Could not submit your application.');
      }

      setIsApplied(true);
      setIsDialogOpen(false);
      setCoverLetter('');
      toast({
        title: 'Application Submitted!',
        description: `You have successfully applied for the ${job.title} position.`,
        variant: 'vibrant',
      });
    } catch (error) {
      setApplyError(error instanceof Error ? error.message : 'Please try again.');
      toast({
        title: 'Application Failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <main id="main-content" className="flex-1 py-12 md:py-16">
        <div className="container mx-auto px-4 md:px-6">
          <Breadcrumbs labels={{ [id]: 'Job' }} />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Skeleton className="h-64 w-full rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </div>
      </main>
    );
  }

  if (!job) {
    return (
      <main id="main-content" className="flex-1 py-24">
        <div className="container mx-auto max-w-xl px-4 text-center">
          <div className="mb-6 text-left"><Breadcrumbs labels={{ [id]: 'Job' }} /></div>
          <h1 className="text-2xl font-bold font-headline">This job is no longer available</h1>
          <p className="mt-2 text-muted-foreground">
            The listing may have been closed or removed. Browse the current openings instead.
          </p>
          <Button asChild className="mt-6">
            <Link href="/jobs">Browse jobs</Link>
          </Button>
        </div>
      </main>
    );
  }

  const logoValue = job.company.logo ?? '';
  const companyLogo = logoValue.startsWith('http')
    ? undefined
    : PlaceHolderImages.find((img) => img.id === logoValue);

  return (
    <main id="main-content" className="flex-1 pt-12 pb-28 md:pt-16 lg:pb-16">
      <div className="container mx-auto px-4 md:px-6">
        <Breadcrumbs labels={{ [id]: job.title }} />
        <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2 min-h-11">
          <Link href={backHref}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to results
          </Link>
        </Button>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-start gap-4">
                  {(companyLogo || logoValue.startsWith('http')) && (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-white p-2 border shadow-sm">
                      <Image
                        src={companyLogo ? companyLogo.imageUrl : logoValue}
                        alt={`${job.company.name} logo`}
                        width={64}
                        height={64}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h1 className="font-headline text-3xl font-bold">{job.title}</h1>
                      {job.isUrgent && (
                        <Badge variant="destructive" className="flex shrink-0 items-center gap-1">
                          <Zap size={14} /> Urgent
                        </Badge>
                      )}
                    </div>
                    <Link
                      href={`/companies/${job.company.id}`}
                      className="text-lg font-semibold text-muted-foreground hover:text-primary"
                    >
                      {job.company.name}
                    </Link>
                    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4" />
                        <span>{job.location}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        <ClientSideDate dateString={job.postedDate} />
                      </div>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Separator className="my-6" />
                <h2 className="font-headline text-xl font-bold mb-4">Job Description</h2>
                <div className="prose prose-sm dark:prose-invert max-w-none text-foreground/85 space-y-4">
                  <p className="whitespace-pre-line">{job.description}</p>
                  {job.requirements && (
                    <>
                      <h3 className="font-semibold text-foreground">Requirements:</h3>
                      <p className="whitespace-pre-line">{job.requirements}</p>
                    </>
                  )}
                </div>
                <Separator className="my-6" />
                <h2 className="font-headline text-xl font-bold mb-4">Required Skills</h2>
                <div className="flex flex-wrap gap-2">
                  {(job.skills ?? []).map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6 lg:sticky lg:top-24 self-start">
            <Card>
              <CardHeader>
                <CardTitle>Job Overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Briefcase /> Job Type
                  </span>
                  <span className="font-semibold">{job.type}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Briefcase /> Experience
                  </span>
                  <span className="font-semibold">{job.experienceLevel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Wallet /> Salary
                  </span>
                  <span className="font-semibold text-foreground">{job.salaryRange}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Clock /> Apply Before
                  </span>
                  <span className="font-semibold">
                    {job.expiresAt
                      ? <ClientSideDate dateString={job.expiresAt} formatType="deadline" />
                      : 'Not specified'}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Apply Now</CardTitle>
              </CardHeader>
              <CardContent>
                {isDemoListing ? (
                  <p className="text-sm text-muted-foreground">
                    This is a sample listing from the demo catalogue. Applications are only
                    accepted for live database listings.
                  </p>
                ) : isApplied ? (
                  // Post-submit confirmation: tell the applicant exactly what happens next.
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden="true" />
                      Application submitted
                    </div>
                    <p className="text-muted-foreground">
                      Thanks for applying to {job.title} at {job.company.name}.
                    </p>
                    <p className="text-muted-foreground">
                      The employer can now review your application. Track its status from your dashboard.
                    </p>
                    <Button asChild variant="outline" className="w-full">
                      <Link href="/dashboard/applications">View my applications</Link>
                    </Button>
                  </div>
                ) : (
                  <>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                      <Button
                        disabled={isApplied || isUserLoading}
                        variant="secondary"
                        className="w-full border-2 border-primary"
                        size="lg"
                        onClick={handleApplyClick}
                      >
                        {isApplied ? 'Applied' : 'Apply Now'}
                      </Button>
                      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
                        <DialogHeader>
                          <DialogTitle>Apply to {job.title}</DialogTitle>
                          <DialogDescription>
                            Your profile will be submitted to {job.company.name}. You can add an
                            optional cover letter below.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                          <div className="grid w-full gap-2">
                            <Label htmlFor="cover-letter">Cover Letter (Optional)</Label>
                            <Textarea
                              id="cover-letter"
                              placeholder="Briefly explain why you're a great fit for this role..."
                              rows={8}
                              maxLength={8000}
                              value={coverLetter}
                              aria-invalid={Boolean(applyError)}
                              aria-describedby={applyError ? 'apply-error' : undefined}
                              onChange={(e) => { setCoverLetter(e.target.value); setApplyError(''); }}
                            />
                            <p className="text-right text-xs text-muted-foreground" aria-live="polite">
                              {coverLetter.length}/8000 characters
                            </p>
                          </div>
                          <FormError id="apply-error">{applyError}</FormError>
                        </div>
                        <DialogFooter>
                          <DialogClose asChild>
                            <Button type="button" variant="outline">
                              Cancel
                            </Button>
                          </DialogClose>
                          <Button type="button" onClick={handleApply} disabled={isSubmitting}>
                            <Send className="mr-2 h-4 w-4" aria-hidden="true" />
                            {isSubmitting ? 'Submitting…' : 'Submit Application'}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <p className="text-xs text-center text-muted-foreground mt-2">
                      Your profile will be shared with {job.company.name}.
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <SocialShareButtons
                  type="job"
                  title={job.title}
                  companyName={job.company.name}
                  description={job.description}
                  location={job.location}
                  salary={job.salaryRange}
                  deadline={job.expiresAt ?? ''}
                />
              </CardContent>
            </Card>

            <p className="px-1 text-center text-xs text-muted-foreground">
              Something wrong with this listing?{' '}
              <Link
                href="/contacts"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Report it
              </Link>
            </p>
          </div>
        </div>

        {relatedJobs.length > 0 && (
          <section aria-labelledby="more-from-company" className="mt-12">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="more-from-company" className="font-headline text-xl font-bold">
                More from {job.company.name}
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/companies/${job.company.id}`}>View company</Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedJobs.map((related) => {
                const initials = related.company.name
                  .split(/\s+/)
                  .map((word) => word[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();
                return (
                  <Link key={related.id} href={`/jobs/${related.id}`} className="group block">
                    <Card className="h-full transition-colors hover:border-primary/40">
                      <CardContent className="flex h-full flex-col gap-3 p-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary text-sm font-semibold text-secondary-foreground"
                            aria-hidden="true"
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold group-hover:text-primary">
                              {related.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {related.company.name}
                            </p>
                          </div>
                        </div>
                        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {related.location}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {related.type}
                          </Badge>
                        </div>
                        {related.salaryRange && (
                          <p className="text-sm font-semibold text-foreground">
                            {related.salaryRange}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Mobile-only sticky apply bar. Sits above the mobile bottom nav so it
          never overlaps it, and only shows for appliable live listings. */}
      {!isDemoListing && !isApplied && (
        <div ref={applyBarRef} className="fixed inset-x-0 bottom-16 z-40 border-t border-border bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 lg:hidden">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{job.title}</p>
              <p className="truncate text-xs text-muted-foreground">{job.salaryRange}</p>
            </div>
            <Button onClick={() => setIsDialogOpen(true)} className="shrink-0">
              Apply Now
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
