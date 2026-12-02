import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { companies, db, ensureDb, jobs, users } from '@/db';
import { authErrorResponse, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { canManageJob, jobMutationSchema, jobSlug, resolveJobCompany, shapeManagedJob } from '@/lib/job-management';
import { notExpired } from '@/lib/query-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public job detail, resolved by UUID or slug.
 * Everything returned here comes from Neon Postgres.
 */
export async function GET(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  let key = '';
  try {
    key = decodeURIComponent(params.id ?? '').trim();
  } catch {
    return NextResponse.json({ error: 'Invalid job identifier.' }, { status: 400 });
  }
  if (!key) {
    return NextResponse.json({ error: 'A job id or slug is required.' }, { status: 400 });
  }

  try {
    const manage = new URL(request.url).searchParams.get('manage') === 'true';
    if (manage && !isUuid(key)) {
      return NextResponse.json({ error: 'A valid job id is required for management.' }, { status: 400 });
    }
    const context = manage ? await requireCapability(request, 'jobs:write') : null;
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
      .where(and(
        isUuid(key) ? eq(jobs.id, key) : eq(jobs.slug, key),
        ...(manage ? [] : [eq(jobs.status, 'active'), notExpired(jobs.expiresAt)]),
      ))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    }

    const { job, company } = row;
    if (context && !canManageJob(context, job, company)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (manage) {
      return NextResponse.json({ item: shapeManagedJob(job, company) });
    }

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
          contactEmail: company.contactEmail ?? '',
          whatsappNumber: company.whatsappNumber ?? '',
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
    const { status, body } = authErrorResponse(error);
    if (status !== 500) return NextResponse.json(body, { status });
    console.error('[api/jobs/[id]] failed:', error);
    return NextResponse.json({ error: 'Could not load the job.' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    const context = await requireCapability(request, 'jobs:write');
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid job id is required.' }, { status: 400 });
    }
    await ensureDb();
    const body = await request.json().catch(() => null);
    const parsed = jobMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the job details and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const [existing] = await db
      .select({ job: jobs, company: companies })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .where(eq(jobs.id, params.id))
      .limit(1);
    if (!existing) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    if (!canManageJob(context, existing.job, existing.company)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const company = parsed.data.companyId
      ? await resolveJobCompany(context, parsed.data.companyId)
      : existing.company;
    if (!company) {
      return NextResponse.json({ error: 'Select a valid company for this listing.' }, { status: 400 });
    }
    if (
      parsed.data.status === 'active' &&
      parsed.data.expiresAt &&
      new Date(parsed.data.expiresAt) <= new Date()
    ) {
      return NextResponse.json({ error: 'An active listing must have a future closing date.' }, { status: 400 });
    }

    const [job] = await db
      .update(jobs)
      .set({
        title: parsed.data.title,
        slug: parsed.data.title === existing.job.title && company.id === existing.company.id
          ? existing.job.slug
          : jobSlug(parsed.data.title, company.slug),
        description: parsed.data.description,
        requirements: parsed.data.requirements || null,
        companyId: company.id,
        employerId: context.isAdmin ? company.employerId ?? context.user.id : context.user.id,
        location: parsed.data.location,
        type: parsed.data.type,
        experienceLevel: parsed.data.experienceLevel,
        salaryRange: parsed.data.salaryRange || null,
        skills: parsed.data.skills,
        isUrgent: parsed.data.isUrgent,
        status: parsed.data.status,
        category: parsed.data.category || null,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, params.id))
      .returning();

    return NextResponse.json({ item: shapeManagedJob(job, company) });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/jobs/[id]] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    const context = await requireCapability(request, 'jobs:write');
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid job id is required.' }, { status: 400 });
    }
    await ensureDb();
    const [existing] = await db
      .select({ job: jobs, company: companies })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .where(eq(jobs.id, params.id))
      .limit(1);
    if (!existing) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    if (!canManageJob(context, existing.job, existing.company)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await db
      .update(jobs)
      .set({ status: 'archived', updatedAt: new Date() })
      .where(eq(jobs.id, params.id));
    return NextResponse.json({ ok: true, archived: true });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/jobs/[id]] DELETE failed:', error);
    return NextResponse.json(body, { status });
  }
}
