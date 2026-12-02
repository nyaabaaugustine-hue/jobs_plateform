import type { Metadata } from 'next';
import { Suspense, type ComponentType } from 'react';
import { and, desc, eq } from 'drizzle-orm';
import PageHero from '@/components/shared/page-hero';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import JobListings from './job-listings';
import JobsSkeleton from './jobs-skeleton';
import { companies, db, ensureDb, jobs } from '@/db';
import { getOrSet } from '@/lib/cache';
import { notExpired } from '@/lib/query-utils';
import type { Job } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Browse jobs',
  description:
    'Search verified roles by keyword, location, category and job type, then apply in minutes.',
};

/**
 * Public job feed rendered from Neon Postgres.
 *
 * The listing, its company cards and the "open positions" count all come from
 * the `jobs`/`companies` tables, so a link always points at a real listing UUID
 * (not a demo id) and the detail page can accept applications.
 *
 * The data load sits behind a `<Suspense>` so the list keeps its instant
 * skeleton without a segment-level `loading.tsx` (which would also wrap
 * `jobs/[id]` and pin its status at 200 — see `jobs-skeleton.tsx`).
 */
export default function JobSearchPage() {
  return (
    <Suspense fallback={<JobsSkeleton />}>
      <JobSearchContent />
    </Suspense>
  );
}

// React 18's JSX types only describe synchronous components (async server
// components became legal in React 19's types), but the RSC runtime renders
// them normally. The assertion is type-level only — runtime behaviour is
// unchanged.
const JobSearchContent = loadJobSearchContent as unknown as ComponentType;

/**
 * Loads the feed AND maps it to the render shape in one step.
 *
 * The mapped `Job[]` is what gets cached (FAULT_TOLERANCE_PLAN.md §5.2):
 * every field is a JSON primitive, so a value served back from Redis (or the
 * stale snapshot) has exactly the same shape as a fresh Postgres row's
 * mapping. Caching the raw drizzle rows instead would hand ISO *strings* to
 * `postedAt.toISOString()` on the cache round-trip — a real bug the local
 * load test caught (cache value shape must be cache-safe).
 */
async function loadJobFeedItems(): Promise<Job[]> {
  const rows = await loadActiveJobs();
  return rows.map(({ job, company }) => ({
    id: job.id,
    title: job.title,
    description: job.description,
    requirements: job.requirements ?? undefined,
    company: {
      id: company.id,
      name: company.name,
      logo: company.logo ?? '',
      industry: company.industry,
      location: company.location,
      description: company.description ?? '',
      website: company.website ?? '',
      employerId: company.employerId ?? '',
      subscriptionTier: company.subscriptionTier,
      rating: company.rating ?? undefined,
    } as Job['company'],
    location: job.location,
    type: job.type,
    experienceLevel: job.experienceLevel,
    salaryRange: job.salaryRange ?? '',
    skills: job.skills,
    isUrgent: job.isUrgent,
    postedDate: job.postedAt.toISOString(),
    expiresAt: job.expiresAt?.toISOString() ?? undefined,
    employerId: job.employerId ?? undefined,
    category: job.category ?? undefined,
    aiPriorityScore: job.aiPriorityScore ?? undefined,
  }));
}

async function loadJobSearchContent() {
  let items: Job[] = [];
  let loadError = false;
  // Degraded = a Postgres blip was absorbed by the cache's last-good
  // snapshot (FAULT_TOLERANCE_PLAN.md §5.1): the feed still renders, with a
  // notice, instead of dropping to the unavailable state.
  let degraded = false;
  try {
    await ensureDb();
    const result = await getOrSet('jobs:feed:items:v1', 60, loadJobFeedItems);
    items = result.data;
    degraded = result.degraded;
  } catch (error) {
    loadError = true;
    console.error('[jobs/page] could not load active jobs:', error);
  }

  return (
    <>
      <PageHero
        title={loadError ? 'Job listings are temporarily unavailable' : 'Find Your Next Opportunity'}
        subtitle={
          loadError
            ? 'We could not load current openings. Please try again.'
            : `Browse through ${items.length} open positions to find your perfect match.`
        }
      />
      <div className="mx-auto w-full px-4 pt-6 lg:px-6">
        <Breadcrumbs />
      </div>
      {degraded && !loadError && (
        <div className="mx-auto w-full max-w-7xl px-4 lg:px-6" role="status">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            Showing recently cached listings — live data is reconnecting.
          </p>
        </div>
      )}
      {loadError ? (
        <main
          id="main-content"
          className="container mx-auto flex w-full max-w-7xl flex-1 items-start px-4 py-10 lg:px-6"
        >
          <div
            role="alert"
            className="w-full rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center"
          >
            <p className="text-foreground">Job listings couldn’t be loaded right now.</p>
            <a
              href="/jobs"
              className="mt-4 inline-block font-semibold text-primary underline-offset-4 hover:underline"
            >
              Reload listings
            </a>
          </div>
        </main>
      ) : (
        <main id="main-content" className="flex flex-1 bg-secondary/30">
          <JobListings initialJobs={items} />
        </main>
      )}
    </>
  );
}

async function loadActiveJobs() {
  return db
    .select({ job: jobs, company: companies })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(and(eq(jobs.status, 'active'), notExpired(jobs.expiresAt)))
    .orderBy(desc(jobs.postedAt));
}
