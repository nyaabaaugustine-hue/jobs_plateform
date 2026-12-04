'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Briefcase, Clock, Heart, MapPin, Zap } from 'lucide-react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useToast } from '@/hooks/use-toast';
import type { Job } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardFooter, CardTitle, CardDescription } from '@/components/ui/card';
import ClientSideDate from '@/components/shared/client-side-date';

type JobCardProps = {
  job: Job;
};

// Module-level cache so every card shares one fetch of the saved-job set.
let savedJobIds: Set<string> | null = null;
let savedJobsPromise: Promise<Set<string>> | null = null;

function loadSavedJobIds(): Promise<Set<string>> {
  if (savedJobIds) return Promise.resolve(savedJobIds);
  if (savedJobsPromise) return savedJobsPromise;
  savedJobsPromise = (async () => {
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) return new Set<string>();
      const response = await fetch('/api/saved-jobs', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) return new Set<string>();
      const data = (await response.json()) as { items?: Array<{ jobId: string }> };
      const ids = new Set((data.items ?? []).map((item) => item.jobId));
      savedJobIds = ids;
      return ids;
    } catch {
      return new Set<string>();
    } finally {
      savedJobsPromise = null;
    }
  })();
  return savedJobsPromise;
}

function companyInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export default function JobCard({ job }: JobCardProps) {
  const { toast } = useToast();
  const companyLogo = PlaceHolderImages.find((img) => img.id === job.company.logo);
  const postedAt = new Date(job.postedDate).getTime();
  const isNew = Number.isFinite(postedAt) && Date.now() - postedAt <= 48 * 60 * 60 * 1000;
  const skills = job.skills ?? [];
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadSavedJobIds().then((ids) => {
      if (cancelled) return;
      setSaved(ids.has(job.id));
    });
    return () => {
      cancelled = true;
    };
  }, [job.id]);

  const toggleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) {
        toast({ title: 'Sign in to save jobs', description: 'Create an account or sign in to save roles for later.', variant: 'destructive' });
        return;
      }
      if (saved) {
        const response = await fetch(`/api/saved-jobs?jobId=${encodeURIComponent(job.id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error('Could not remove this job.');
        setSaved(false);
        savedJobIds?.delete(job.id);
        toast({ title: 'Removed from saved jobs', variant: 'vibrant' });
      } else {
        const response = await fetch('/api/saved-jobs', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId: job.id }),
        });
        if (!response.ok) throw new Error('Could not save this job.');
        setSaved(true);
        savedJobIds?.add(job.id);
        toast({ title: 'Saved for later', variant: 'vibrant' });
      }
    } catch (error) {
      toast({ title: 'Could not update saved jobs', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card p-5 shadow-elev-1 transition-[border-color,box-shadow] duration-200 hover:border-primary/40 hover:shadow-elev-2 focus-within:border-primary/50">
      <CardHeader className="mb-3 flex flex-row items-start gap-3 p-0">
        {companyLogo ? (
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border bg-white p-1">
            <Image
              src={companyLogo.imageUrl}
              alt={`${job.company.name} logo`}
              fill
              sizes="2.75rem"
              className="object-contain"
            />
          </div>
        ) : (
          // No matching placeholder image: fall back to an initials avatar so
          // the card never renders a broken or empty logo slot.
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-primary/10 text-sm font-bold text-primary"
            aria-hidden="true"
          >
            {companyInitials(job.company.name)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <CardTitle className="text-base font-semibold leading-snug tracking-normal text-foreground">
            <Link
              href={`/jobs/${job.id}`}
              className="rounded-sm transition-colors after:absolute after:inset-0 after:content-[''] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                try {
                  window.sessionStorage.setItem('chapel-hill-jobs-return-url', window.location.href);
                } catch {
                  // Storage may be disabled; the detail page falls back to /jobs.
                }
              }}
            >
              {job.title}
            </Link>
          </CardTitle>
          <CardDescription className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="font-medium text-foreground/80">{job.company.name}</span>
            <span aria-hidden="true" className="text-muted-foreground">
              &middot;
            </span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{job.location}</span>
            </span>
          </CardDescription>
        </div>
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void toggleSave();
          }}
          aria-pressed={saved}
          aria-label={saved ? 'Remove from saved jobs' : 'Save job for later'}
          disabled={saving}
          className="relative z-10 -mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:text-primary disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Heart className={cn('h-4 w-4', saved && 'fill-primary text-primary')} aria-hidden="true" />
        </button>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 p-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {isNew && (
            <Badge variant="success" className="px-2 py-0.5 text-[11px] font-semibold">
              New
            </Badge>
          )}
          <Badge
            variant="secondary"
            className="gap-1 border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
          >
            <Briefcase className="h-3 w-3" aria-hidden="true" />
            {job.type}
          </Badge>
          <Badge
            variant="outline"
            className="border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          >
            {job.experienceLevel}
          </Badge>
          {job.isUrgent && (
            <Badge variant="warning" className="gap-1 px-2 py-0.5 text-[11px] font-semibold">
              <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
              Urgent
            </Badge>
          )}
        </div>

        <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
          {job.description}
        </p>

        {skills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Top skills">
            {skills.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
              >
                {skill}
              </span>
            ))}
            {skills.length > 4 && (
              <span className="text-[11px] font-medium text-muted-foreground">
                +{skills.length - 4} more
              </span>
            )}
          </div>
        )}
      </CardContent>

      <CardFooter className="mt-4 flex items-end justify-between gap-3 border-t border-border p-0 pt-3">
        <div className="min-w-0">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Salary
          </span>
          <span className="block truncate text-sm font-semibold text-foreground">
            {job.salaryRange || 'Not listed'}
          </span>
          <span className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3" aria-hidden="true" />
            <ClientSideDate dateString={job.postedDate} />
          </span>
        </div>
        {/* Decorative affordance: the stretched title link already covers the card. */}
        <span
          aria-hidden="true"
          className="mb-0.5 inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary transition-all group-hover:gap-2"
        >
          View details
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </CardFooter>
    </Card>
  );
}
