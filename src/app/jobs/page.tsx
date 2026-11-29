import type { Metadata } from 'next';
import { Suspense, type ComponentType } from 'react';
import { and, desc, eq } from 'drizzle-orm';
import PageHero from '@/components/shared/page-hero';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import JobListings from './job-listings';
import JobsSkeleton from './jobs-skeleton';
import { companies, db, ensureDb, jobs } from '@/db';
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

async function loadJobSearchContent() {
  let rows: Awaited<ReturnType<typeof loadActiveJobs>> = [];
  let loadError = false;
  try {
    await ensureDb();
    rows = await loadActiveJobs();
  } catch (error) {
    loadError = true;
    console.error('[jobs/page] could not load active jobs:', error);
  }

  const items: Job[] = rows.map(({ job, company }) => ({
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
