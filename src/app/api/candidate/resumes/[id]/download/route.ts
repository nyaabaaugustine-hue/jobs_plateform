import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { candidateResumes, db, ensureDb } from '@/db';
import { authErrorResponse, requireCapability } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { getStorage } from '@/lib/neon-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Presigns a CV owned by the caller. The storage key never leaves the server
 * for anyone else, and the URL is deliberately short-lived.
 */
export async function GET(
  request: Request,
  { params: __p }: { params: Promise<{ id: string }> },
) {
    const params = await __p;
  try {
    const context = await requireCapability(request, 'storage:write');
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid CV id is required.' }, { status: 400 });
    }

    await ensureDb();
    const [row] = await db
      .select()
      .from(candidateResumes)
      .where(and(
        eq(candidateResumes.id, params.id),
        eq(candidateResumes.userId, context.user.id),
      ))
      .limit(1);

    if (!row) return NextResponse.json({ error: 'CV not found.' }, { status: 404 });

    const files = getStorage();
    if (!(await files.exists(row.storageKey))) {
      return NextResponse.json({ error: 'The stored CV file could not be found.' }, { status: 404 });
    }

    const url = await files.url(row.storageKey, { expiresIn: 300 });
    return NextResponse.json({ url, name: row.name });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/candidate/resumes/[id]/download] failed:', error);
    return NextResponse.json(body, { status });
  }
}
