
import type { Metadata } from 'next';
import CompanyCard from '@/components/company-card';
import PageHero from '@/components/shared/page-hero';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { desc, eq } from 'drizzle-orm';
import { companies, db, ensureDb, jobs } from '@/db';
import type { Company } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Companies',
  description: 'Explore the companies hiring on Chapel Hill and the roles they are filling.',
};

export default async function CompaniesPage() {
  await ensureDb();
  const [companyRows, jobRows] = await Promise.all([
    db.select().from(companies).orderBy(desc(companies.rating)),
    db
      .select({ companyId: jobs.companyId })
      .from(jobs)
      .where(eq(jobs.status, 'active')),
  ]);

  const counts = new Map<string, number>();
  for (const row of jobRows) {
    counts.set(row.companyId, (counts.get(row.companyId) ?? 0) + 1);
  }

  const companyItems: Company[] = companyRows.map((company) => ({
    id: company.id,
    name: company.name,
    logo: company.logo ?? '',
    industry: company.industry,
    location: company.location,
    description: company.description ?? '',
    website: company.website ?? '',
    employerId: company.employerId ?? '',
    size: company.size ?? undefined,
    subscriptionTier: company.subscriptionTier ?? undefined,
    rating: company.rating ?? undefined,
    activeJobs: counts.get(company.id) ?? 0,
  }));

  const bgImage = PlaceHolderImages.find((p) => p.id === 'blog-post-1');

  return (
    <>
      <PageHero
        title="Browse Companies"
        subtitle="Find your next opportunity by exploring the best companies."
      />
      <main id="main-content" className="relative flex-1 py-20">
        {bgImage && (
            <Image
                src={bgImage.imageUrl}
                alt={bgImage.description}
                fill
                className="object-cover z-0"
                data-ai-hint={bgImage.imageHint}
            />
        )}
        <div className="absolute inset-0 bg-background/90 z-10" />
        <div className="relative z-20 container mx-auto px-4 md:px-6">
          <Breadcrumbs />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {companyItems.map((company) => (
              <CompanyCard key={company.id} company={company} />
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
