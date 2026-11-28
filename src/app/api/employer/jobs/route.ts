import { count, desc, eq, inArray, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, companies, db, ensureDb, jobs } from '@/db';
import { authErrorResponse, requireCapability } from '@/lib/authz';
import { shapeManagedJob } from '@/lib/job-management';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const context = await requireCapability(request, 'jobs:write');
    await ensureDb();

    const companyPredicate = context.isAdmin
      ? undefined
      : or(
          eq(companies.employerId, context.user.id),
          ...(context.user.companyId ? [eq(companies.id, context.user.companyId)] : []),
        );
    const companyRows = await db
      .select({ id: companies.id })
      .from(companies)
      .where(companyPredicate);
    const companyIds = companyRows.map((company) => company.id);
    if (!companyIds.length) return NextResponse.json({ items: [], total: 0 });

    const [rows, countRow, applicantCounts] = await Promise.all([
      db
        .select({ job: jobs, company: companies })
        .from(jobs)
        .innerJoin(companies, eq(jobs.companyId, companies.id))
        .where(inArray(jobs.companyId, companyIds))
        .orderBy(desc(jobs.postedAt))
        .limit(250),
      db.select({ total: count() }).from(jobs).where(inArray(jobs.companyId, companyIds)),
      db
        .select({ jobId: applications.jobId, total: count() })
        .from(applications)
        .groupBy(applications.jobId),
    ]);

    const countsByJob = new Map(applicantCounts.map((row) => [row.jobId, row.total]));
    return NextResponse.json({
      items: rows.map(({ job, company }) =>
        shapeManagedJob(job, company, countsByJob.get(job.id) ?? 0),
      ),
      total: countRow[0]?.total ?? 0,
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/employer/jobs] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
