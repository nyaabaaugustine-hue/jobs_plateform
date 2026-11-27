'use client';

import dynamic from 'next/dynamic';
import { DUMMY_JOBS, DUMMY_COMPANIES, DUMMY_LOCATIONS, JOB_CATEGORIES, DUMMY_USERS } from '@/lib/data';
import TopCompanies from '@/components/top-companies';
import FeaturedJobs from '@/components/featured-jobs';
import WhyChooseUs from '@/components/why-choose-us';
import HiringSection from '@/components/hiring-section';
import JobsByLocation from '@/components/jobs-by-location';
import LatestNews from '@/components/latest-news';
import VolunteerSection from '@/components/volunteer-section';
import Faq from '@/components/faq';
import Image from 'next/image';
import { ChevronDown } from 'lucide-react';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

// Bulletproof Dynamic Rendering to solve hydration mismatches
const HeroSearchForm = dynamic(() => import('@/components/hero-search-form'), {
  ssr: false,
  loading: () => <div className="h-32 w-full max-w-4xl mx-auto bg-card/80 animate-pulse rounded-2xl" />
});

const SubscriptionSection = dynamic(() => import('@/components/subscription-section'), {
  ssr: false,
  loading: () => (
    <section className="py-20 bg-background">
      <div className="container mx-auto max-w-7xl px-6 lg:px-12">
        <div className="h-64 w-full bg-muted animate-pulse rounded-[3rem]" />
      </div>
    </section>
  )
});

const Testimonials = dynamic(() => import('@/components/testimonials'), { 
  ssr: false, 
  loading: () => (
    <section className="py-20 bg-background">
      <div className="container mx-auto max-w-7xl px-6 lg:px-12">
        <div className="h-[600px] w-full bg-muted animate-pulse rounded-3xl" />
      </div>
    </section>
  )
});

export default function HomePage() {
  const companies = DUMMY_COMPANIES.slice(0, 10);
  const jobs = DUMMY_JOBS;
  const categories = JOB_CATEGORIES.map(c => c.name);
  
  const latestPosts = [
    {
      id: '1',
      slug: 'mastering-react-hooks',
      title: 'Mastering React Hooks: A Deep Dive',
      excerpt: 'Learn how to leverage React Hooks to write cleaner, more efficient code in your Next.js applications.',
      content: '<p>React Hooks are essential for modern web development. From state management to side effects, we cover the core concepts every developer should master.</p>',
      image: 'blog-post-2',
      date: '2024-07-15T12:00:00Z',
      author: DUMMY_USERS[0],
      status: 'Published' as const,
    },
    {
      id: '2',
      slug: 'innovation-in-african-fintech',
      title: 'The Future of Innovation in African Fintech',
      excerpt: 'Exploring how mobile-first solutions are reshaping the financial landscape across the continent.',
      content: '',
      image: 'ad-hubtel',
      date: '2024-07-20T10:00:00Z',
      author: DUMMY_USERS[1],
      status: 'Published' as const,
    },
    {
      id: '3',
      slug: 'ai-career-matching-strategy',
      title: 'AI Career Matching: The New Recruitment Frontier',
      excerpt: 'How artificial intelligence is helping top talent find their perfect professional home faster than ever.',
      content: '',
      image: 'blog-post-4',
      date: '2024-07-22T09:00:00Z',
      author: DUMMY_USERS[2],
      status: 'Published' as const,
    }
  ];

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
              <HeroSearchForm />
            </div>
            <div className="mt-7 flex justify-center animate-in fade-in duration-1000 delay-500">
                <div className="inline-flex items-center gap-3 rounded-full border border-white/25 bg-white/10 px-4 py-2 backdrop-blur">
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
                    {/* Do not fabricate a number. Swap this for the real total
                        once the homepage reads live jobs from the database. */}
                    <span className="text-sm font-bold text-white">New roles added every week</span>
                </div>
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

      <div id="home-sections" />

      {/* 2. Hiring Section */}
      <HiringSection />

      {/* 3. Top Companies */}
      <TopCompanies companies={companies} />

      {/* 4. Featured Jobs */}
      <FeaturedJobs jobs={jobs} categories={categories} />

      {/* 5. Why Chapel Hill */}
      <WhyChooseUs />

      {/* 6. Kickstart Your Career */}
      <VolunteerSection />

      {/* 7. Jobs By Location */}
      <JobsByLocation locations={DUMMY_LOCATIONS} />

      {/* 8. Success Stories */}
      <Testimonials />

      {/* 9. Our News and Stories */}
      <LatestNews posts={latestPosts} />

      {/* 10. FAQ Section */}
      <Faq />

      {/* 11. Subscription Section */}
      <SubscriptionSection />
    </main>
  );
}
