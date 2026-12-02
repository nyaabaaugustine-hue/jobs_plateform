import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminRoles, db, ensureDb, users } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateUserSchema = z.object({
  role: z.enum(['jobSeeker', 'employer', 'recruiter', 'hiringManager', 'admin']).optional(),
  professionalTitle: z.string().trim().max(120).optional(),
  name: z.string().trim().min(1).max(120).optional(),
});

export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    const context = await requireAdmin(request);
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid user id is required.' }, { status: 400 });
    }

    await ensureDb();
    const body = await request.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid user update payload.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    if (params.id === context.user.id && parsed.data.role && parsed.data.role !== 'admin') {
      return NextResponse.json(
        { error: 'You cannot remove your own administrator role.' },
        { status: 409 },
      );
    }

    const [existing] = await db.select().from(users).where(eq(users.id, params.id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
    if (parsed.data.role !== undefined) updates.role = parsed.data.role;
    if (parsed.data.professionalTitle !== undefined) {
      updates.professionalTitle = parsed.data.professionalTitle || null;
    }
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(users)
        .set(updates)
        .where(eq(users.id, params.id))
        .returning();

      if (parsed.data.role === 'admin') {
        await tx
          .insert(adminRoles)
          .values({ userId: params.id, permissions: ['*'] })
          .onConflictDoNothing();
      } else if (parsed.data.role !== undefined) {
        await tx.delete(adminRoles).where(eq(adminRoles.userId, params.id));
      }

      return row;
    });

    return NextResponse.json({
      item: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar ?? '',
        role: updated.role,
        isAdmin: updated.role === 'admin',
        professionalTitle: updated.professionalTitle ?? '',
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/users/[id]] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}
