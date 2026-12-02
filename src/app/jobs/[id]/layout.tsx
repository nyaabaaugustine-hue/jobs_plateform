import type { Metadata } from 'next';
import { eq } from 'drizzle-orm';
import { companies, db, ensureDb, jobs } from '@/db';

/**
 * The detail page itself is a client component, so the shareable title and
 * description come from this layout. Unknown ids and malformed uuids fall back
 * to the generic title instead of failing the render.
 */
export async function generateMetadata({
  params,
}: {
  // Next 15: `params` is a Promise.
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  try {
    await ensureDb();
    const { id } = await params;
    const [row] = await db
      .select({
        title: jobs.title,
        company: companies.name,
        location: jobs.location,
        logo: companies.logo,
      })
      .from(jobs)
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .where(eq(jobs.id, id))
      .limit(1);

    if (!row) return { title: 'Job details' };

    const description = [
      row.company ? `at ${row.company}` : null,
      row.location ? `in ${row.location}` : null,
    ]
      .filter(Boolean)
      .join(' ');

    const summary = description
      ? `${row.title} ${description}. View the role and apply on Chapel Hill.`
      : `${row.title}. View the role and apply on Chapel Hill.`;

    return {
      title: row.title,
      description: summary,
      openGraph: {
        type: 'article',
        siteName: 'Chapel Hill',
        title: row.title,
        description: summary,
        // Job shares use the hiring company's logo when it exists, otherwise
        // the branded card, since this object replaces the layout's openGraph.
        images: [
          row.logo
            ? { url: row.logo, alt: row.company ?? row.title }
            : {
                url: '/og-image.png',
                width: 1200,
                height: 630,
                type: 'image/png',
                alt: 'Chapel Hill - Managers & Consulting',
              },
        ],
      },
    };
  } catch {
    return { title: 'Job details' };
  }
}

export default function JobDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
