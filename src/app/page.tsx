import {
  GHANA_REGIONS,
  REGION_IMAGE_IDS,
  REGION_SEARCH_TERMS,
  regionForLocation,
} from '@/lib/ghana-regions';
import TopCompanies from '@/components/top-companies';
import FeaturedJobs from '@/components/featured-jobs';
import WhyChooseUs from '@/components/why-choose-us';
import PremiumHeroSlider from '@/components/premium-hero-slider';
import EventsShowcase from '@/components/events-showcase';
import { upcomingEvents, pastEvents } from '@/lib/events';
import JobsByLocation from '@/components/jobs-by-location';
import LatestNews from '@/components/latest-news';
import { PremiumMapLocation } from '@/components/premium-map-location';
import VolunteerSection from '@/components/volunteer-section';
import Faq from '@/components/faq';
import SubscriptionSection from '@/components/subscription-section';
import PartnerLogos from '@/components/partner-logos';
import JobSeekerSteps from '@/components/job-seeker-steps';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { getSiteContact, SALARY_CONTACT_KEY } from '@/lib/site-contact';
import { count, desc, eq, inArray } from 'drizzle-orm';
import { blogPosts, companies, db, ensureDb, jobs, users } from '@/db';
import { getOrSet } from '@/lib/cache';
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

type HomepagePostRow = {
  post: typeof blogPosts.$inferSelect;
  author: typeof users.$inferSelect;
};

async function loadHomepagePosts(): Promise<HomepagePostRow[]> {
  return db
    .select({ post: blogPosts, author: users })
    .from(blogPosts)
    .innerJoin(users, eq(blogPosts.authorId, users.id))
    .where(eq(blogPosts.status, 'Published'))
    .orderBy(desc(blogPosts.publishedAt))
    .limit(3);
}

export default async function HomePage() {
  let homeDataUnavailable = false;
  let newsUnavailable = false;
  let jobRows: Awaited<ReturnType<typeof loadHomepageJobs>> = [];
  let companyRows: Awaited<ReturnType<typeof loadHomepageCompanies>> = [];
  let activeJobRows: Awaited<ReturnType<typeof loadActiveJobBreakdown>> = [];
  let postRows: HomepagePostRow[] = [];

  try {
    await ensureDb();
    jobRows = await loadHomepageJobs();
    // The group-by scan is the homepage's most expensive query; cache-aside
    // with stale-on-error keeps the region/job-count widgets alive through a
    // Postgres blip (FAULT_TOLERANCE_PLAN.md §5.2). Rows are JSON-safe
    // primitives (string/string/number), so caching them is shape-stable.
    const breakdown = await getOrSet('home:job-breakdown:v1', 120, loadActiveJobBreakdown);
    activeJobRows = breakdown.data;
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
      postRows = await loadHomepagePosts();
    } catch (error) {
      newsUnavailable = true;
      console.error('[homepage] could not load latest articles:', error);
    }
  }

  const jobsByCompany = new Map<string, number>();
  const regionStats = new Map(
    GHANA_REGIONS.map((region) => [
      region,
      { jobs: 0, companies: new Set<string>() },
    ]),
  );
  for (const row of activeJobRows) {
    jobsByCompany.set(row.companyId, (jobsByCompany.get(row.companyId) ?? 0) + row.count);
    const region = regionForLocation(row.location);
    if (!region) continue;
    const stats = regionStats.get(region)!;
    stats.jobs += row.count;
    stats.companies.add(row.companyId);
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
  // Every Ghanaian region gets a tile. Regions with live jobs sort first; the
  // rest remain browseable with zero counts instead of silently disappearing.
  const rankedRegions = GHANA_REGIONS.map((name) => {
    const stats = regionStats.get(name)!;
    return {
      name,
      jobs: stats.jobs,
      companies: stats.companies.size,
      imageId: REGION_IMAGE_IDS[name],
      query: REGION_SEARCH_TERMS[name],
    };
  }).sort((a, b) => b.jobs - a.jobs || a.name.localeCompare(b.name));

  const homepageLocations = rankedRegions;

  const avatars = ['avatar-1', 'avatar-2', 'avatar-3']
    .map((id) => PlaceHolderImages.find((photo) => photo.id === id))
    .filter((photo): photo is NonNullable<typeof photo> => Boolean(photo))
    .map(({ imageUrl, description, imageHint }) => ({ imageUrl, description, imageHint }));

  const salaryContact = await getSiteContact(SALARY_CONTACT_KEY);

  return (
    <main id="main-content" className="flex-1 bg-background">
      {/* 1. Premium hero carousel (job seekers + employers + live roles) */}
      <PremiumHeroSlider
        jobs={homepageJobs}
        popularKeywords={categories.slice(0, 3)}
        popularLocations={homepageLocations.slice(0, 2).map((entry) => entry.name)}
        avatars={avatars}
        salaryContact={salaryContact}
      />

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

      {/* 2. Top Companies */}
      <TopCompanies companies={activeCompanies} />

      {/* 3. Featured Jobs */}
      <FeaturedJobs jobs={homepageJobs} categories={categories} />

      {/* 4. Upcoming & past events */}
      <EventsShowcase
        upcoming={upcomingEvents}
        past={pastEvents}
        limit={3}
        showViewAll
      />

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

      {/* 12. Partner logos, immediately above the footer */}
      <PartnerLogos />

      {/* 13. Premium Map Location - at the very bottom before footer */}
      <PremiumMapLocation />
    </main>
  );
}
