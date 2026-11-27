import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { companies, db, ensureDb, jobs, users } from '@/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Public job detail, resolved by UUID or slug.
 * Everything returned here comes from Neon Postgres.
 */
export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const key = decodeURIComponent(params.id ?? '').trim();
  if (!key) {
    return NextResponse.json({ error: 'A job id or slug is required.' }, { status: 400 });
  }

  try {
    await ensureDb();

    const [row] = await db
      .select({
        job: jobs,
        company: companies,
        employerName: users.name,
      })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .leftJoin(users, eq(jobs.employerId, users.id))
      .where(
        and(
          UUID_RE.test(key) ? eq(jobs.id, key) : eq(jobs.slug, key),
          eq(jobs.status, 'active'),
        ),
      )
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    }

    const { job, company } = row;

    return NextResponse.json({
      item: {
        id: job.id,
        slug: job.slug,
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
        },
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
      },
    });
  } catch (error) {
    console.error('[api/jobs/[id]] failed:', error);
    return NextResponse.json({ error: 'Could not load the job.' }, { status: 500 });
  }
}
