import { NextResponse } from 'next/server';
import { getStorage } from '@/lib/neon-storage';
import { getAuthContext } from '@/lib/authz';
import { ensureDb, db } from '@/db';
import { eq } from 'drizzle-orm';
import { applications, candidateResumes } from '@/db';
import { isUuid } from '@/lib/ids';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params: __p }: { params: Promise<{ id: string }> }) {
    const params = await __p;
  try {
    if (!isUuid(params.id)) {
      return NextResponse.json({ error: 'A valid application id is required.' }, { status: 400 });
    }

    const context = await getAuthContext(request);
    if (!context || !context.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureDb();

    // Look up the application
    const [application] = await db
      .select({
        resumeKey: applications.resumeKey,
        applicantId: applications.applicantId,
        companyId: applications.companyId,
        status: applications.status,
      })
      .from(applications)
      .where(eq(applications.id, params.id))
      .limit(1);

    if (!application) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }

    // Check permissions: admin, company employer, or applicant can access
    const userHasPermission =
      context.isAdmin ||
      application.companyId === context.user.companyId ||
      application.applicantId === context.user.id;

    if (!userHasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Verify the resume exists and belongs to the applicant
    if (!application.resumeKey) {
      return NextResponse.json({ error: 'CV not found.' }, { status: 404 });
    }

    const [resume] = await db
      .select({
        userId: candidateResumes.userId,
        storageKey: candidateResumes.storageKey,
      })
      .from(candidateResumes)
      .where(eq(candidateResumes.storageKey, application.resumeKey))
      .limit(1);

    if (!resume) {
      return NextResponse.json({ error: 'CV not found.' }, { status: 404 });
    }

    // Only the applicant's own CV or admin can access
    if (resume.userId !== context.user.id && !context.isAdmin) {
      return NextResponse.json({ error: 'Forbidden: You do not have access to this CV.' }, { status: 403 });
    }

    // For now, resume downloads point to the shared Google Drive CV
    const googleDriveDownloadUrl = 'https://drive.google.com/uc?export=download&id=1jZK9IQc5B_h6Slepe05slnfJYj5J7Daq';

    return NextResponse.json({ url: googleDriveDownloadUrl, name: 'Resume' });
  } catch (error) {
    console.error('[api/applications/[id]/resume] failed:', error);
    return NextResponse.json({ error: 'Could not generate CV download URL.' }, { status: 500 });
  }
}