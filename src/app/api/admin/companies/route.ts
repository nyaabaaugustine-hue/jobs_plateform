import { randomUUID } from 'node:crypto';
import { asc, count, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { companies, db, ensureDb, jobs } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const companyCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  industry: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().default(''),
  website: z.string().trim().max(240).optional().default(''),
  contactEmail: z.string().trim().max(160).optional().default(''),
  whatsappNumber: z.string().trim().max(40).optional().default(''),
  logo: z.string().trim().max(500).optional().default('company-logo-1'),
  subscriptionTier: z.enum(['basic', 'pro', 'enterprise']).optional().default('basic'),
});

function slugifyCompany(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return `${base || 'company'}-${randomUUID().slice(0, 6)}`;
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();

    const [companyRows, jobCounts] = await Promise.all([
      db.select().from(companies).orderBy(asc(companies.name)),
      db
        .select({ companyId: jobs.companyId, total: count() })
        .from(jobs)
        .where(eq(jobs.status, 'active'))
        .groupBy(jobs.companyId),
    ]);

    const activeByCompany = new Map(jobCounts.map((r) => [r.companyId, r.total]));
    return NextResponse.json({
      items: companyRows.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        logo: c.logo ?? 'company-logo-1',
        industry: c.industry,
        location: c.location,
        description: c.description ?? '',
        website: c.website ?? '',
        contactEmail: c.contactEmail ?? '',
        whatsappNumber: c.whatsappNumber ?? '',
        employerId: c.employerId ?? '',
        subscriptionTier: c.subscriptionTier,
        rating: c.rating ?? 0,
        activeJobs: activeByCompany.get(c.id) ?? 0,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/companies] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();

    const body = await request.json().catch(() => null);
    const parsed = companyCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the company details and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(companies)
      .values({
        name: parsed.data.name,
        slug: slugifyCompany(parsed.data.name),
        industry: parsed.data.industry,
        location: parsed.data.location,
        description: parsed.data.description || null,
        website: parsed.data.website || null,
        contactEmail: parsed.data.contactEmail || null,
        whatsappNumber: parsed.data.whatsappNumber || null,
        logo: parsed.data.logo || 'company-logo-1',
        subscriptionTier: parsed.data.subscriptionTier,
      })
      .returning();

    return NextResponse.json(
      {
        item: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          logo: created.logo ?? 'company-logo-1',
          industry: created.industry,
          location: created.location,
          description: created.description ?? '',
          website: created.website ?? '',
          contactEmail: created.contactEmail ?? '',
          whatsappNumber: created.whatsappNumber ?? '',
          employerId: created.employerId ?? '',
          subscriptionTier: created.subscriptionTier,
          rating: created.rating ?? 0,
          activeJobs: 0,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/companies] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}
