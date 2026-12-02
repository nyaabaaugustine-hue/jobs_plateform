import { NextResponse } from 'next/server';
import { getStorage } from '@/lib/neon-storage';
import { getAuthContext } from '@/lib/authz';
import { ensureDb, db } from '@/db';
import { eq, and } from 'drizzle-orm';
import { isUuid } from '@/lib/ids';
import { candidateResumes } from '@/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params: __p }: { params: Promise<{ id: string }> }) {
    const params = await __p;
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

    // For now, resume downloads point to the shared Google Drive CV
    const googleDriveDownloadUrl = 'https://drive.google.com/uc?export=download&id=1jZK9IQc5B_h6Slepe05slnfJYj5J7Daq';

    return NextResponse.json({ url: googleDriveDownloadUrl, name: resume.name });
  } catch (error) {
    console.error('[api/candidate/resumes/[id]/download] failed:', error);
    return NextResponse.json({ error: 'Could not generate download URL.' }, { status: 500 });
  }
}