import { NextResponse } from 'next/server';
import { getStorage } from '@/lib/neon-storage';
import { getAuthContext } from '@/lib/authz';
import { ensureDb, db } from '@/db';
import { eq, and } from 'drizzle-orm';
import { isUuid } from '@/lib/ids';
import { candidateResumes } from '@/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid CV id is required.' }, { status: 400 });
    }

    const context = await getAuthContext(request);
    if (!context || !context.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureDb();

    // Look up the CV by its database id and verify it belongs to the user
    const [resume] = await db
      .select()
      .from(candidateResumes)
      .where(and(
        eq(candidateResumes.id, params.id),
        eq(candidateResumes.userId, context.user.id),
      ))
      .limit(1);

    if (!resume) {
      return NextResponse.json({ error: 'CV not found.' }, { status: 404 });
    }

    const storage = getStorage();
    const url = await storage.url(resume.storageKey, { expiresIn: 3600 });

    return NextResponse.json({ url });
  } catch (error) {
    console.error('[api/candidate/resumes/[id]/download] failed:', error);
    return NextResponse.json({ error: 'Could not generate download URL.' }, { status: 500 });
  }
}