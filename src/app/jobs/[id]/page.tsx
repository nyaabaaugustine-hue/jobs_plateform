import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, ensureDb } from '@/db';
import { jobs } from '@/db/schema';
import { isUuid } from '@/lib/ids';
import { isLegacyDemoJobId } from '@/lib/legacy-demo-jobs';
import JobDetail from './job-detail';

interface JobDetailPageProps {
  // Next 15: `params` is a Promise.
  params: Promise<{ id: string }>;
}

/**
 * Job detail route.
 *
 * The heavy lifting lives in the client component (`job-detail.tsx`), but the
 * existence check runs here on the server so a missing job answers with a real
 * `404` instead of a soft-200 error page:
 *
 *  - UUID segment  -> must exist in Postgres, otherwise `notFound()`.
 *  - slug segment  -> must exist in Postgres, unless it is one of the legacy
 *    bundled demo ids (`/jobs/job-1`) the client still renders as a fallback.
 */
export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = await params;

  await ensureDb();

  if (isUuid(id)) {
    const [row] = await db
      .select({ id: jobs.id })
      .from(jobs)
      .where(eq(jobs.id, id))
      .limit(1);
    if (!row) notFound();
  } else {
    const [row] = await db
      .select({ id: jobs.id })
      .from(jobs)
      .where(eq(jobs.slug, id))
      .limit(1);
    const isLegacyDemo = isLegacyDemoJobId(id);
    if (!row && !isLegacyDemo) notFound();
  }

  return <JobDetail params={{ id }} />;
}
