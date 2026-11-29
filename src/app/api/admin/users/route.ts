import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { adminRoles, companies, db, ensureDb, users } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { escapeLike } from '@/lib/query-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_ROLES = ['jobSeeker', 'employer', 'recruiter', 'hiringManager', 'admin'] as const;

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim();
    const role = searchParams.get('role')?.trim();
    const limit = Math.min(Math.max(Number(searchParams.get('limit') ?? 100) || 100, 1), 200);
    const offset = Math.max(Number(searchParams.get('offset') ?? 0) || 0, 0);

    if (role && !(VALID_ROLES as readonly string[]).includes(role)) {
      return NextResponse.json({ error: 'Invalid role filter.' }, { status: 400 });
    }

    const conditions = [];
    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      conditions.push(
        or(
          ilike(users.name, pattern),
          ilike(users.email, pattern),
          ilike(users.professionalTitle, pattern),
        )!,
      );
    }
    if (role) {
      conditions.push(eq(users.role, role as (typeof VALID_ROLES)[number]));
    }

    const where = conditions.length ? and(...conditions) : undefined;
    const rows = await db
      .select({
        user: users,
        companyName: companies.name,
        hasAdminGrant: adminRoles.userId,
      })
      .from(users)
      .leftJoin(companies, eq(users.companyId, companies.id))
      .leftJoin(adminRoles, eq(users.id, adminRoles.userId))
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    return NextResponse.json({
      items: rows.map(({ user, companyName, hasAdminGrant }) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar ?? '',
        role: user.role,
        isAdmin: user.role === 'admin' || Boolean(hasAdminGrant),
        professionalTitle: user.professionalTitle ?? '',
        companyId: user.companyId ?? undefined,
        companyName: companyName ?? undefined,
        profileData: user.profileData ?? undefined,
        createdAt: user.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/users] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
