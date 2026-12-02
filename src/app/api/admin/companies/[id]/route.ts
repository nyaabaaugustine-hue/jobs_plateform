import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { companies, db, ensureDb } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const companyUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  industry: z.string().trim().min(2).max(100).optional(),
  location: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  website: z.string().trim().max(240).optional(),
  contactEmail: z.string().trim().max(160).optional(),
  whatsappNumber: z.string().trim().max(40).optional(),
  logo: z.string().trim().max(500).optional(),
  subscriptionTier: z.enum(['basic', 'pro', 'enterprise']).optional(),
});

export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    await requireAdmin(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid company id is required.' }, { status: 400 });
    }
    await ensureDb();

    const body = await request.json().catch(() => null);
    const parsed = companyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the company details and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const updates: Partial<typeof companies.$inferInsert> = { updatedAt: new Date() };
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.industry !== undefined) updates.industry = parsed.data.industry;
    if (parsed.data.location !== undefined) updates.location = parsed.data.location;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description || null;
    if (parsed.data.website !== undefined) updates.website = parsed.data.website || null;
    if (parsed.data.contactEmail !== undefined) updates.contactEmail = parsed.data.contactEmail || null;
    if (parsed.data.whatsappNumber !== undefined) updates.whatsappNumber = parsed.data.whatsappNumber || null;
    if (parsed.data.logo !== undefined) updates.logo = parsed.data.logo || null;
    if (parsed.data.subscriptionTier !== undefined) updates.subscriptionTier = parsed.data.subscriptionTier;

    const [updated] = await db
      .update(companies)
      .set(updates)
      .where(eq(companies.id, params.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: 'Company not found.' }, { status: 404 });
    }

    return NextResponse.json({
      item: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        logo: updated.logo ?? 'company-logo-1',
        industry: updated.industry,
        location: updated.location,
        description: updated.description ?? '',
        website: updated.website ?? '',
        contactEmail: updated.contactEmail ?? '',
        whatsappNumber: updated.whatsappNumber ?? '',
        employerId: updated.employerId ?? '',
        subscriptionTier: updated.subscriptionTier,
        rating: updated.rating ?? 0,
      },
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/companies/[id]] PATCH failed:', error);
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
      return NextResponse.json({ error: 'A valid company id is required.' }, { status: 400 });
    }
    await ensureDb();

    const [deleted] = await db
      .delete(companies)
      .where(eq(companies.id, params.id))
      .returning();
    if (!deleted) {
      return NextResponse.json({ error: 'Company not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/companies/[id]] DELETE failed:', error);
    return NextResponse.json(body, { status });
  }
}
