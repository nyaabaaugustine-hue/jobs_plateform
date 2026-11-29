import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, ensureDb, users } from '@/db';
import { authErrorResponse, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const roleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['employer', 'recruiter', 'hiringManager']),
});

export async function GET(request: Request) {
  const limited = await rateLimit({
    key: `employer-team:${clientIp(request)}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limited.success) return tooManyRequests(limited);

  try {
    const context = await requireCapability(request, 'jobs:write');
    await ensureDb();
    const companyId = context.user.companyId;
    const rows = companyId
      ? await db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            avatar: users.avatar,
            role: users.role,
            professionalTitle: users.professionalTitle,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(eq(users.companyId, companyId))
          .orderBy(desc(users.createdAt))
          .limit(100)
      : [];

    return NextResponse.json({ items: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/employer/team] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(request: Request) {
  const limited = await rateLimit({
    key: `employer-team:write:${clientIp(request)}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (!limited.success) return tooManyRequests(limited);

  try {
    const context = await requireCapability(request, 'jobs:write');
    const body = await request.json().catch(() => null);
    const parsed = roleSchema.safeParse(body);
    if (!parsed.success || !isUuid(parsed.data.userId)) {
      return NextResponse.json({ error: 'A valid user and role are required.' }, { status: 400 });
    }
    await ensureDb();

    const [member] = await db
      .select({ id: users.id, companyId: users.companyId })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);
    if (!member || member.companyId !== context.user.companyId) {
      return NextResponse.json({ error: 'Team member not found.' }, { status: 404 });
    }

    const [updated] = await db
      .update(users)
      .set({ role: parsed.data.role })
      .where(eq(users.id, parsed.data.userId))
      .returning();

    return NextResponse.json({ item: updated });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/employer/team] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}
