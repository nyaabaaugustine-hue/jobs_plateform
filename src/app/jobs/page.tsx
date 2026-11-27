import { desc, eq } from 'drizzle-orm';
import PageHero from '@/components/shared/page-hero';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import JobListings from './job-listings';
import { companies, db, ensureDb, jobs } from '@/db';
import type { Job } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Public job feed rendered from Neon Postgres.
 *
 * The listing, its company cards and the "open positions" count all come from
 * the `jobs`/`companies` tables, so a link always points at a real listing UUID
 * (not a demo id) and the detail page can accept applications.
 */
export default async function JobSearchPage() {
  await ensureDb();

  const rows = await db
    .select({ job: jobs, company: companies })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(eq(jobs.status, 'active'))
    .orderBy(desc(jobs.postedAt));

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
    employerId: job.employerId ?? undefined,
    category: job.category ?? undefined,
    aiPriorityScore: job.aiPriorityScore ?? undefined,
  }));

  return (
    <>
      <PageHero
        title="Find Your Next Opportunity"
        subtitle={`Browse through ${items.length} open positions to find your perfect match.`}
      />
      <div className="mx-auto w-full px-4 pt-6 lg:px-6">
        <Breadcrumbs />
      </div>
      <main id="main-content" className="flex flex-1 bg-secondary/30">
        <JobListings initialJobs={items} />
      </main>
    </>
  );
}
