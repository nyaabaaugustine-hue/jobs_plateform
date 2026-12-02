import type { Metadata } from 'next';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { companies, db, ensureDb, jobs } from '@/db';
import { notExpired } from '@/lib/query-utils';
import type { Job } from '@/lib/types';
import type { OpportunityFilter } from '@/lib/opportunity-categories';
import OpportunitiesContent from './opportunities-content';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Internships & volunteer opportunities',
  description:
    'Explore internships, student attachments and volunteer roles from verified employers on Chapel Hill.',
};

function parseFilter(value: string | string[] | undefined): OpportunityFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'internship' || raw === 'volunteer' ? raw : 'all';
}

/**
 * Internship and volunteer listings come from the same `jobs` table as the
 * main board. Only the three editorial category cards are static copy.
 */
async function loadOpportunities(): Promise<Job[]> {
  const rows = await db
    .select({ job: jobs, company: companies })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(
      and(
        eq(jobs.status, 'active'),
        inArray(jobs.type, ['Internship', 'Volunteer']),
        notExpired(jobs.expiresAt),
      ),
    )
    .orderBy(desc(jobs.postedAt));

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
      size: company.size ?? undefined,
      subscriptionTier: company.subscriptionTier ?? undefined,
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

export default async function OpportunitiesPage({
  searchParams,
}: {
  // Next 15: `searchParams` is a Promise.
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  let items: Job[] = [];
  try {
    await ensureDb();
    items = await loadOpportunities();
  } catch (error) {
    console.error('[opportunities/page] could not load opportunities:', error);
  }

  // Next 15: `searchParams` resolves before it can be read.
  const params = await searchParams;
  return <OpportunitiesContent jobs={items} initialFilter={parseFilter(params?.type)} />;
}
