import { and, count, desc, eq, ilike, ne, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDb, jobs, companies } from '@/db';
import { authErrorResponse, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { jobMutationSchema, jobSlug, resolveJobCompany, shapeManagedJob } from '@/lib/job-management';
import {
  ALLOWED_EXPERIENCE_LEVELS,
  ALLOWED_JOB_TYPES,
  escapeLike,
  notExpired,
  type ExperienceLevelValue,
  type JobTypeValue,
} from '@/lib/query-utils';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public job feed backed by Postgres.
 *
 * GET /api/jobs?q=react&location=Accra&type=Full-time&experience=Senior&limit=20
 */
export async function GET(request: Request) {
  const limitResult = await rateLimit({
    key: `jobs:list:${clientIp(request)}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  try {
    await ensureDb();

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') ?? searchParams.get('keyword'))?.trim();
    const location = searchParams.get('location')?.trim();
    const type = searchParams.get('type')?.trim();
    const experience = searchParams.get('experience')?.trim();
    const companyId = searchParams.get('company')?.trim();
    const excludeId = searchParams.get('exclude')?.trim();
    const limit = Math.min(
      Math.max(Number(searchParams.get('limit') ?? 20) || 20, 1),
      100,
    );
    const offset = Math.max(Number(searchParams.get('offset') ?? 0) || 0, 0);

    if (type && !(ALLOWED_JOB_TYPES as readonly string[]).includes(type)) {
      return NextResponse.json(
        { error: `Invalid job type. Expected one of: ${ALLOWED_JOB_TYPES.join(', ')}` },
        { status: 400 },
      );
    }
    if (experience && !(ALLOWED_EXPERIENCE_LEVELS as readonly string[]).includes(experience)) {
      return NextResponse.json(
        { error: `Invalid experience level. Expected one of: ${ALLOWED_EXPERIENCE_LEVELS.join(', ')}` },
        { status: 400 },
      );
    }
    if (companyId && !isUuid(companyId)) {
      return NextResponse.json({ error: 'Invalid company id.' }, { status: 400 });
    }
    if (excludeId && !isUuid(excludeId)) {
      return NextResponse.json({ error: 'Invalid exclude job id.' }, { status: 400 });
    }

    const conditions = [eq(jobs.status, 'active'), notExpired(jobs.expiresAt)];
    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      conditions.push(
        or(
          ilike(jobs.title, pattern),
          ilike(jobs.description, pattern),
        )!,
      );
    }
    if (location) conditions.push(ilike(jobs.location, `%${escapeLike(location)}%`));
    if (type) conditions.push(eq(jobs.type, type as JobTypeValue));
    if (experience) {
      conditions.push(eq(jobs.experienceLevel, experience as ExperienceLevelValue));
    }
    if (companyId) conditions.push(eq(jobs.companyId, companyId));
    if (excludeId) conditions.push(ne(jobs.id, excludeId));

    const whereClause = and(...conditions);
    const [rows, totalRows] = await Promise.all([
      db
        .select({ job: jobs, company: companies })
        .from(jobs)
        .innerJoin(companies, eq(jobs.companyId, companies.id))
        .where(whereClause)
        .orderBy(desc(jobs.postedAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(jobs)
        .where(whereClause),
    ]);

    const items = rows.map(({ job, company }) => ({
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
        size: company.size ?? undefined,
        subscriptionTier: company.subscriptionTier,
        rating: company.rating ?? undefined,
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
      aiPriorityScore: job.aiPriorityScore ?? undefined,
    }));

    return NextResponse.json({
      items,
      count: items.length,
      total: totalRows[0]?.total ?? items.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error('[api/jobs] GET failed:', error);
    return NextResponse.json({ error: 'Could not load jobs.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    // Only administrators may publish listings. Employers keep `jobs:write` for
    // editing/archiving the listings they already own.
    const context = await requireCapability(request, 'jobs:create');
    const limitResult = await rateLimit({
      key: `jobs:create:${context.user.id}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (!limitResult.success) return tooManyRequests(limitResult);

    await ensureDb();
    const body = await request.json().catch(() => null);
    const parsed = jobMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the job details and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const company = await resolveJobCompany(context, parsed.data.companyId);
    if (!company) {
      return NextResponse.json(
        { error: context.isAdmin ? 'Select a valid company for this listing.' : 'Your account is not linked to a company that can post jobs.' },
        { status: context.isAdmin ? 400 : 403 },
      );
    }
    if (
      parsed.data.status === 'active' &&
      parsed.data.expiresAt &&
      new Date(parsed.data.expiresAt) <= new Date()
    ) {
      return NextResponse.json({ error: 'An active listing must have a future closing date.' }, { status: 400 });
    }

    const [job] = await db
      .insert(jobs)
      .values({
        title: parsed.data.title,
        slug: jobSlug(parsed.data.title, company.slug),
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
      })
      .returning();

    return NextResponse.json({ item: shapeManagedJob(job, company) }, { status: 201 });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/jobs] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}
