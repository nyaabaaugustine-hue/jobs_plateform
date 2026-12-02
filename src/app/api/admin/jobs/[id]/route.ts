import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { companies, db, ensureDb, jobs } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { invalidateCache } from '@/lib/cache';
import { isUuid } from '@/lib/ids';
import { jobMutationSchema, jobSlug, resolveJobCompany, shapeManagedJob } from '@/lib/job-management';

/** Public catalogue keys derived from the jobs table (src/lib/cache.ts). */
function invalidateJobCatalogue(): void {
  invalidateCache(['jobs:feed:items:v1', 'home:job-breakdown:v1', 'companies:featured']);
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const jobStatusOnlySchema = z.object({
  status: z.enum(['draft', 'active', 'closed', 'archived']),
});

export async function GET(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    await requireAdmin(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid job id is required.' }, { status: 400 });
    }
    await ensureDb();
    const [row] = await db
      .select({ job: jobs, company: companies })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .where(eq(jobs.id, params.id))
      .limit(1);
    if (!row) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    return NextResponse.json({ item: shapeManagedJob(row.job, row.company) });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/jobs/[id]] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    const context = await requireAdmin(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid job id is required.' }, { status: 400 });
    }
    await ensureDb();
    const body = await request.json().catch(() => null);

    // Allow partial status-only updates from moderation queue.
    if (
      body &&
      typeof body === 'object' &&
      !Array.isArray(body) &&
      Object.keys(body).every((key) => key === 'status')
    ) {
      const statusOnly = jobStatusOnlySchema.safeParse(body);
      if (!statusOnly.success) {
        return NextResponse.json({ error: 'Invalid job status.' }, { status: 400 });
      }
      const [existingRow] = await db
        .select({ job: jobs, company: companies })
        .from(jobs)
        .innerJoin(companies, eq(jobs.companyId, companies.id))
        .where(eq(jobs.id, params.id))
        .limit(1);
      if (!existingRow) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });

      const [updated] = await db
        .update(jobs)
        .set({ status: statusOnly.data.status, updatedAt: new Date() })
        .where(eq(jobs.id, params.id))
        .returning();
      invalidateJobCatalogue();
      return NextResponse.json({ item: shapeManagedJob(updated, existingRow.company) });
    }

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
        employerId: company.employerId ?? context.user.id,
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

    invalidateJobCatalogue();
    return NextResponse.json({ item: shapeManagedJob(job, company) });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/jobs/[id]] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    await requireAdmin(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid job id is required.' }, { status: 400 });
    }
    await ensureDb();
    const [job] = await db
      .update(jobs)
      .set({ status: 'archived', updatedAt: new Date() })
      .where(eq(jobs.id, params.id))
      .returning();
    if (!job) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    invalidateJobCatalogue();
    return NextResponse.json({ ok: true, archived: true });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/jobs/[id]] DELETE failed:', error);
    return NextResponse.json(body, { status });
  }
}
