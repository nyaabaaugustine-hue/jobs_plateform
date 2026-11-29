import { desc, eq } from 'drizzle-orm';
import { db, ensureDb, jobs, users } from '@/db';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import BrowseCandidatesContent, {
  type BrowseCandidate,
  type InviteJob,
} from './browse-candidates-content';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export default async function BrowseCandidatesPage() {
  await ensureDb();

  const [candidateRows, activeJobs, heroImage] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        professionalTitle: users.professionalTitle,
        avatar: users.avatar,
        profileData: users.profileData,
        aiScore: users.aiScore,
      })
      .from(users)
      .where(eq(users.role, 'jobSeeker'))
      .orderBy(desc(users.createdAt))
      .limit(48),
    db
      .select({ id: jobs.id, title: jobs.title, location: jobs.location })
      .from(jobs)
      .where(eq(jobs.status, 'active'))
      .orderBy(desc(jobs.postedAt))
      .limit(30),
    Promise.resolve(PlaceHolderImages.find((photo) => photo.id === 'hero-main')),
  ]);

  const candidates: BrowseCandidate[] = candidateRows.map((row) => {
    const data = (row.profileData ?? {}) as Record<string, unknown>;
    const avatar = row.avatar ?? '';
    return {
      id: row.id,
      name: row.name,
      professionalTitle: row.professionalTitle ?? '',
      avatarUrl: PlaceHolderImages.find((photo) => photo.id === avatar)?.imageUrl ?? avatar,
      skills: list(data.skills).map(text).filter(Boolean),
      experienceCount: list(data.experience).length,
      matchScore: row.aiScore === null ? null : Math.min(100, Math.max(0, row.aiScore)),
    };
  });

  const inviteJobs: InviteJob[] = activeJobs.map((job) => ({
    id: job.id,
    title: job.title,
    location: job.location,
  }));

  return (
    <BrowseCandidatesContent
      candidates={candidates}
      jobs={inviteJobs}
      heroImageUrl={heroImage?.imageUrl}
    />
  );
}
