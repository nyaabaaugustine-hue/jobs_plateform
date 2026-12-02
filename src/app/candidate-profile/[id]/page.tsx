import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { db, ensureDb, users } from '@/db';
import { isUuid } from '@/lib/ids';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import CandidateProfileDetail, {
  type CandidateProfile,
} from './candidate-profile-detail';

// Next 15: `params` is a Promise.
type CandidateProfilePageProps = { params: Promise<{ id: string }> };

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Data saved by the candidate profile editor, normalised for public display. */
function toCandidateProfile(row: typeof users.$inferSelect): CandidateProfile {
  const data = record(row.profileData);
  const avatar = row.avatar ?? '';

  return {
    id: row.id,
    name: row.name,
    professionalTitle: row.professionalTitle ?? '',
    location: text(data.location),
    avatarUrl: PlaceHolderImages.find((photo) => photo.id === avatar)?.imageUrl ?? avatar,
    bio: text(data.bio),
    skills: list(data.skills).map(text).filter(Boolean),
    experience: list(data.experience)
      .map((item, index) => {
        const entry = record(item);
        return {
          id: text(entry.id) || `experience-${index}`,
          title: text(entry.title),
          company: text(entry.company),
          period: text(entry.period),
          description: text(entry.description),
        };
      })
      .filter((entry) => entry.title || entry.company),
    education: list(data.education)
      .map((item, index) => {
        const entry = record(item);
        return {
          id: text(entry.id) || `education-${index}`,
          institution: text(entry.institution),
          degree: text(entry.degree),
          period: text(entry.period),
        };
      })
      .filter((entry) => entry.institution || entry.degree),
    resumeUrl: text(data.resumeUrl),
  };
}

export default async function CandidateProfilePage({ params }: CandidateProfilePageProps) {
  const { id } = await params;
  // User IDs are UUID columns; reject anything else before querying Postgres.
  if (!isUuid(id)) notFound();

  await ensureDb();
  const [row] = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  // Only public job-seeker profiles are visible. Missing ids now set a real
  // 404 status on the server instead of after client hydration.
  if (!row || row.role !== 'jobSeeker') notFound();

  return <CandidateProfileDetail profile={toCandidateProfile(row)} />;
}
