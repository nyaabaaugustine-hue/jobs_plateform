import { DUMMY_LOCATIONS } from '@/lib/data';
import TopCompanies from '@/components/top-companies';
import FeaturedJobs from '@/components/featured-jobs';
import WhyChooseUs from '@/components/why-choose-us';
import HiringSection from '@/components/hiring-section';
import JobsByLocation from '@/components/jobs-by-location';
import LatestNews from '@/components/latest-news';
import VolunteerSection from '@/components/volunteer-section';
import Faq from '@/components/faq';
import HeroSearchForm from '@/components/hero-search-form';
import SubscriptionSection from '@/components/subscription-section';
import JobSeekerSteps from '@/components/job-seeker-steps';
import Image from 'next/image';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { count, desc, eq, inArray } from 'drizzle-orm';
import { blogPosts, companies, db, ensureDb, jobs, users } from '@/db';
import type { BlogPost, Company, Job } from '@/lib/types';

// A job board homepage must reflect new listings quickly. The root layout
// reads the per-request CSP nonce via `headers()`, which opts this route into
// dynamic rendering anyway (the smoke report's "mark / dynamic" option): no
// ISR window, and no 1-year s-maxage for a fully static page.
export const dynamic = 'force-dynamic';

async function loadHomepageJobs() {
  return db
    .select({ job: jobs, company: companies })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(eq(jobs.status, 'active'))
    .orderBy(desc(jobs.postedAt))
    .limit(9);
}

async function loadHomepageCompanies(companyIds: string[]) {
  if (companyIds.length === 0) return [];
  return db.select().from(companies).where(inArray(companies.id, companyIds));
}

async function loadActiveJobBreakdown() {
  return db
    .select({
      companyId: jobs.companyId,
      location: jobs.location,
      count: count(),
    })
    .from(jobs)
    .where(eq(jobs.status, 'active'))
    .groupBy(jobs.companyId, jobs.location);
}

export default async function HomePage() {
  let homeDataUnavailable = false;
  let newsUnavailable = false;
  let jobRows: Awaited<ReturnType<typeof loadHomepageJobs>> = [];
  let companyRows: Awaited<ReturnType<typeof loadHomepageCompanies>> = [];
  let activeJobRows: Awaited<ReturnType<typeof loadActiveJobBreakdown>> = [];
  let postRows: { post: typeof blogPosts.$inferSelect; author: typeof users.$inferSelect }[] = [];

  try {
    await ensureDb();
    jobRows = await loadHomepageJobs();
    activeJobRows = await loadActiveJobBreakdown();
    const activeJobCounts = new Map<string, number>();
    for (const row of activeJobRows) {
      activeJobCounts.set(
        row.companyId,
        (activeJobCounts.get(row.companyId) ?? 0) + row.count,
      );
    }
    const topCompanyIds = Array.from(activeJobCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([companyId]) => companyId);
    companyRows = await loadHomepageCompanies(topCompanyIds);
  } catch (error) {
    homeDataUnavailable = true;
    console.error('[homepage] could not load jobs and companies:', error);
  }

  if (!homeDataUnavailable) {
    try {
      postRows = await db
        .select({ post: blogPosts, author: users })
        .from(blogPosts)
        .innerJoin(users, eq(blogPosts.authorId, users.id))
        .where(eq(blogPosts.status, 'Published'))
        .orderBy(desc(blogPosts.publishedAt))
        .limit(3);
    } catch (error) {
      newsUnavailable = true;
      console.error('[homepage] could not load latest articles:', error);
    }
  }

  const jobsByCompany = new Map<string, number>();
  const locationsByName = new Map<string, { jobs: number; companies: Set<string> }>();
  for (const row of activeJobRows) {
    jobsByCompany.set(row.companyId, (jobsByCompany.get(row.companyId) ?? 0) + row.count);
    const location = locationsByName.get(row.location) ?? {
      jobs: 0,
      companies: new Set<string>(),
    };
    location.jobs += row.count;
    location.companies.add(row.companyId);
    locationsByName.set(row.location, location);
  }

  const homepageJobs: Job[] = jobRows.map(({ job, company }) => ({
    id: job.id,
    title: job.title,
    description: job.description,
    requirements: job.requirements ?? undefined,
    company: {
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
      activeJobs: jobsByCompany.get(company.id) ?? 0,
    },
    location: job.location,
    type: job.type,
    experienceLevel: job.experienceLevel,
    salaryRange: job.salaryRange ?? '',
    skills: job.skills,
    isUrgent: job.isUrgent,
    postedDate: job.postedAt.toISOString(),
    expiresAt: job.expiresAt?.toISOString() ?? undefined,
    employerId: job.employerId ?? undefined,
    category: job.category ?? undefined,
    aiPriorityScore: job.aiPriorityScore ?? undefined,
  }));

  const homepageCompanies: Company[] = companyRows.map((company) => ({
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
    activeJobs: jobsByCompany.get(company.id) ?? 0,
  }));

  const latestPosts: BlogPost[] | null =
    homeDataUnavailable || newsUnavailable
      ? null
      : postRows.map(({ post, author }) => ({
          id: post.id,
          slug: post.slug,
          title: post.title,
          content: post.content,
          excerpt: post.excerpt ?? '',
          image: post.image ?? 'latest-news-bg',
          date: (post.publishedAt ?? post.createdAt).toISOString(),
          author: {
            id: author.id,
            name: author.name,
            email: author.email,
            avatar: author.avatar ?? '',
            role: author.role,
          },
          status: 'Published',
        }));

  const activeCompanies = homepageCompanies
    .filter((company) => (company.activeJobs ?? 0) > 0)
    .sort((a, b) => (b.activeJobs ?? 0) - (a.activeJobs ?? 0));
  const categories = Array.from(
    new Set(
      homepageJobs
        .map((job) => job.category)
        .filter((category): category is string => Boolean(category)),
    ),
  );
  const homepageLocations = Array.from(locationsByName, ([name, stats]) => ({
    name,
    jobs: stats.jobs,
    companies: stats.companies.size,
    imageId:
      DUMMY_LOCATIONS.find((preset) =>
        name.toLowerCase().includes(preset.name.toLowerCase()),
      )?.imageId ?? '',
  }))
    .sort((a, b) => b.jobs - a.jobs)
    .slice(0, 6);

  const heroImage = PlaceHolderImages.find(p => p.id === 'hero-main');
  const avatars = ['avatar-1', 'avatar-2', 'avatar-3'];

  return (
    <main id="main-content" className="flex-1 bg-background">
      {/* 1. Hero Section */}
      <section className="relative w-full h-[650px] flex items-center justify-center text-center overflow-hidden bg-hero-radial">
        {heroImage && (
          <Image
            src={heroImage.imageUrl}
            alt={heroImage.description}
            fill
            className="object-cover z-0"
            data-ai-hint={heroImage.imageHint}
            priority
            sizes="100vw"
          />
        )}
        {/* Gradient scrim keeps the white copy and the primary-coloured accent
            legible over any hero photo, unlike a flat 60% wash. */}
        <div className="absolute inset-0 z-10 bg-gradient-to-b from-black/75 via-black/55 to-black/40" />
        <div className="relative z-20 container mx-auto px-6 max-w-4xl">
          <div className="flex flex-col space-y-6">
            <h1 className="text-5xl md:text-7xl font-black tracking-tight text-white animate-in fade-in slide-in-from-bottom-4 duration-1000 font-headline">
              Find Your Next Job, <span className="text-primary">Faster.</span>
            </h1>
            <p className="text-xl text-white/80 font-bold max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-200">
              Discover your next career move with verified employers and salary transparency.
            </p>
            <div className="w-full mt-8 animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-400">
              <HeroSearchForm
                popularKeywords={categories.slice(0, 3)}
                popularLocations={homepageLocations.slice(0, 2).map((entry) => entry.name)}
              />
            </div>
            <div className="mt-7 flex justify-center animate-in fade-in duration-1000 delay-500">
                <a
                  href="/jobs"
                  className="group inline-flex items-center gap-3 rounded-full border border-white/25 bg-white/10 px-4 py-2 backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                    <div className="flex -space-x-3">
                        {avatars.map(av => {
                            const img = PlaceHolderImages.find(p => p.id === av);
                            return (
                                <Avatar key={av} className="border-2 border-white/30 h-8 w-8">
                                    {img && <AvatarImage src={img.imageUrl} />}
                                    <AvatarFallback>U</AvatarFallback>
                                </Avatar>
                            )
                        })}
                    </div>
                    <span className="relative flex h-2 w-2" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    <span className="text-sm font-bold text-white">
                      {homepageJobs.length > 0
                        ? `${homepageJobs.length} fresh opportunities featured`
                        : 'New roles are added regularly'}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-white transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                </a>
            </div>
          </div>
        </div>
        {/* Scroll cue so the fold is not a dead end on tall hero. */}
        <a
          href="#home-sections"
          className="absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-1 text-white/80 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:flex"
          aria-label="Scroll down to browse jobs"
        >
          <span className="text-[11px] font-semibold uppercase tracking-widest">Browse jobs</span>
          <ChevronDown className="h-5 w-5 animate-bounce motion-reduce:animate-none" aria-hidden="true" />
        </a>
      </section>

      {(homeDataUnavailable || newsUnavailable) && (
        <div
          role="status"
          className="container mx-auto max-w-7xl px-6 pt-6 lg:px-12"
        >
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
            {homeDataUnavailable
              ? 'Live listings are temporarily unavailable. Please try again shortly.'
              : 'Latest articles are temporarily unavailable. Please try again shortly.'}
          </p>
        </div>
      )}

      <div id="home-sections" />

      {/* 2. Hiring Section */}
      <HiringSection />

      {/* 3. Top Companies */}
      <TopCompanies companies={activeCompanies} />

      {/* 4. Featured Jobs */}
      <FeaturedJobs jobs={homepageJobs} categories={categories} />

      {/* 5. Why Chapel Hill */}
      <WhyChooseUs />

      {/* 6. Kickstart Your Career */}
      <VolunteerSection />

      {/* 7. Jobs By Location */}
      <JobsByLocation locations={homepageLocations} />

      {/* 8. Candidate journey */}
      <JobSeekerSteps />

      {/* 9. Our News and Stories */}
      <LatestNews posts={latestPosts} />

      {/* 10. FAQ Section */}
      <Faq />

      {/* 11. Subscription Section */}
      <SubscriptionSection />
    </main>
  );
}
