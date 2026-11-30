'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ScanFace,
  UsersRound,
  Wallet,
} from 'lucide-react';
import HeroSearchForm from '@/components/hero-search-form';
import { GmailIcon, WhatsAppIcon } from '@/components/brand-icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import type { Job } from '@/lib/types';
import { whatsappDeepLink } from '@/lib/company-contact';
import { cn } from '@/lib/utils';
import { PlaceHolderImages } from '@/lib/placeholder-images';

const SLIDE_DURATION = 4000;

/** Stored logos are placeholder ids; resolve them to small square Cloudinary logos. */
function companyLogoUrl(logo: string) {
  const url = /^https?:\/\//.test(logo)
    ? logo
    : PlaceHolderImages.find((image) => image.id === logo)?.imageUrl ?? '';
  return url.includes('res.cloudinary.com/')
    ? url.replace('/image/upload/', '/image/upload/c_thumb,w_96,h_96,q_auto:good/')
    : url;
}

type HeroPhoto = { imageUrl: string; description: string; imageHint?: string };

type PremiumHeroSliderProps = {
  jobs: Job[];
  popularKeywords: string[];
  popularLocations: string[];
  avatars: HeroPhoto[];
  salaryContact?: { email?: string; whatsappNumber?: string };
};

/** The five supplied Cloudinary assets, used exactly as provided. */
const slides = [
  {
    id: 'find',
    image:
      'https://res.cloudinary.com/z43ds8bn/image/upload/v1795938390/hands-young-african-american-male-applicant-passing-documents-passport_236854-55700.jpg',
    eyebrow: 'Curated for ambitious talent',
    title: 'Find Your Next Job,',
    accent: 'Faster.',
    description:
      'Discover your next career move with verified employers and salary transparency.',
  },
  {
    id: 'hire',
    image:
      'https://res.cloudinary.com/z43ds8bn/image/upload/v1795847346/colleagues-virtual-meeting-laptop_482257-76502.jpg',
    eyebrow: 'For teams that hire',
    title: 'Build your team',
    accent: 'with confidence',
    description:
      'Explore employer tools, company profiles, and current opportunities in one place.',
  },
  {
    id: 'flex',
    image:
      'https://res.cloudinary.com/z43ds8bn/image/upload/v1795847346/architect-using-transparent-tablet-smart-construction-technology_53876-105048.jpg',
    eyebrow: 'Flexible by design',
    title: 'Work that fits',
    accent: 'your life',
    description:
      'From remote-first roles to on-site teams, find the setup that works for you.',
  },
  {
    id: 'pay',
    image:
      'https://res.cloudinary.com/z43ds8bn/image/upload/v1795938456/close-up-young-african-businesswoman-holding-clipboard-using-mobile-phone_23-2148190664.jpg',
    eyebrow: 'Salary transparency',
    title: 'Pay you can',
    accent: 'actually see',
    description:
      'Every listing shows the range up front, so you can apply with confidence.',
  },
  {
    id: 'people',
    image:
      'https://res.cloudinary.com/z43ds8bn/image/upload/v1795938457/diverse-people-working-office_53876-30720.jpg',
    eyebrow: 'Real people, real roles',
    title: 'Your next team',
    accent: 'is here',
    description:
      'Meet the teams building Ghana’s next chapter — and find where you belong.',
  },
] as const;

const employerBenefits = [
  'Explore company profiles and current job listings.',
  'Compare employer plans before you get started.',
  'Review applications from the employer workspace.',
];

const quickFilters = [
  { label: 'Remote', params: { types: 'Remote' } },
  { label: 'Technology', params: { keyword: 'Technology' } },
  { label: 'Design', params: { keyword: 'Design' } },
  { label: 'Data Science', params: { keyword: 'Data Science' } },
];

const transparencyPoints = [
  { icon: Wallet, title: 'Ranges up front', copy: 'Know the budget before you apply.' },
  { icon: BadgeCheck, title: 'Verified employers', copy: 'Every company is reviewed.' },
  { icon: ScanFace, title: 'Clear requirements', copy: 'See what each role really needs.' },
];

function jobsUrl(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value?.trim()) search.set(key, value.trim());
  }
  const query = search.toString();
  return query ? `/jobs?${query}` : '/jobs';
}

export default function PremiumHeroSlider({
  jobs,
  popularKeywords,
  popularLocations,
  avatars,
  salaryContact,
}: PremiumHeroSliderProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(prefersReducedMotion);
  const slide = slides[index];
  const salaryEmail = salaryContact?.email?.trim() ?? '';
  const salaryWhatsappHref = whatsappDeepLink(
    salaryContact?.whatsappNumber,
    'Hello Chapel Hill, I would like to know more about salary transparency on job listings.',
  );

  const goTo = useCallback((next: number) => {
    setIndex((next + slides.length) % slides.length);
  }, []);

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % slides.length), SLIDE_DURATION);
    return () => window.clearTimeout(timer);
  }, [index, paused, reduceMotion]);

  const renderBody = () => {
    switch (slide.id) {
      case 'find':
        return (
          <>
            <HeroSearchForm
              popularKeywords={popularKeywords}
              popularLocations={popularLocations}
            />
            <div className="mt-4 hidden justify-center animate-in fade-in duration-1000 delay-500 sm:mt-7 sm:flex">
              <Link
                href="/jobs"
                className="group inline-flex items-center gap-3 rounded-[6%] border border-white/25 bg-white/10 px-4 py-2 backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span className="flex -space-x-3">
                  {avatars.map((avatar, avatarIndex) => (
                    <Avatar key={avatar.imageUrl ?? avatarIndex} className="border-2 border-white/30 h-8 w-8">
                      {avatar.imageUrl && <AvatarImage src={avatar.imageUrl} />}
                      <AvatarFallback>U</AvatarFallback>
                    </Avatar>
                  ))}
                </span>
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="text-sm font-bold text-white">
                  {jobs.length > 0
                    ? `${jobs.length} fresh opportunities featured`
                    : 'New roles are added regularly'}
                </span>
                <ArrowRight
                  className="h-4 w-4 text-white transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </>
        );
      case 'hire':
        return (
          <>
            <ul className="mx-auto mt-2 max-w-2xl space-y-3 text-left">
              {employerBenefits.map((benefit) => (
                <li key={benefit} className="flex items-center gap-3 text-white/90">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[6%] bg-emerald-400/15 ring-1 ring-emerald-300/40">
                    <BadgeCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-bold sm:text-base">{benefit}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Button
                asChild
                size="lg"
                className="rounded-xl bg-primary px-8 font-black text-primary-foreground shadow-xl transition-all hover:brightness-110 active:scale-95"
              >
                <Link href="/companies">
                  Browse Companies <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-xl border-white/30 bg-white/5 px-8 font-black text-white backdrop-blur transition-all hover:bg-white/15 active:scale-95"
              >
                <Link href="/pricing">View Pricing</Link>
              </Button>
            </div>
          </>
        );
      case 'flex':
        return (
          <>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {quickFilters.map((filter) => (
                <Link
                  key={filter.label}
                  href={jobsUrl(filter.params)}
                  className="rounded-[6%] border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  {filter.label}
                </Link>
              ))}
            </div>
            <div className="mt-8">
              <Button
                asChild
                size="lg"
                className="rounded-xl bg-primary px-8 font-black text-primary-foreground shadow-xl transition-all hover:brightness-110 active:scale-95"
              >
                <Link href="/jobs">
                  Browse jobs <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </>
        );
      case 'pay':
        return (
          <>
            <div className="mx-auto mt-2 grid max-w-3xl gap-3 sm:grid-cols-3">
              {transparencyPoints.map(({ icon: Icon, title, copy }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/15 bg-white/[0.07] p-4 text-left backdrop-blur-md"
                >
                  <Icon className="mb-2 h-5 w-5 text-emerald-300" aria-hidden="true" />
                  <p className="text-sm font-black text-white">{title}</p>
                  <p className="mt-1 text-xs text-white/70">{copy}</p>
                </div>
              ))}
            </div>
            {(salaryEmail || salaryWhatsappHref) && (
              <div className="mx-auto mt-4 w-full max-w-3xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/70">
                  Questions about pay? Talk to us
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {salaryEmail && (
                    <Button
                      asChild
                      size="sm"
                      className="h-10 rounded-[6%] border border-white/25 bg-white/15 px-5 font-black text-white backdrop-blur transition-colors hover:bg-white/25"
                    >
                      <a href={`mailto:${salaryEmail}`}>
                        <GmailIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                        Email us
                      </a>
                    </Button>
                  )}
                  {salaryWhatsappHref && (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-10 rounded-[6%] border-emerald-300/50 bg-emerald-300/10 px-5 font-black text-white transition-colors hover:bg-emerald-300/20"
                    >
                      <a href={salaryWhatsappHref} target="_blank" rel="noopener noreferrer">
                        <WhatsAppIcon className="mr-2 h-4 w-4 text-emerald-300" aria-hidden="true" />
                        Send WhatsApp message
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            )}
            <div className="mt-8">
              <Button
                asChild
                size="lg"
                className="rounded-xl bg-primary px-8 font-black text-primary-foreground shadow-xl transition-all hover:brightness-110 active:scale-95"
              >
                <Link href="/jobs">
                  See openings <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </>
        );
      default:
        return (
          <>
            <div className="mx-auto mt-2 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-bold text-white/85">
              <span className="inline-flex items-center gap-2">
                <UsersRound className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                People-first teams
              </span>
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                Across Ghana
              </span>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Button
                asChild
                size="lg"
                className="rounded-xl bg-primary px-8 font-black text-primary-foreground shadow-xl transition-all hover:brightness-110 active:scale-95"
              >
                <Link href="/companies">
                  Browse Companies <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-xl border-white/30 bg-white/5 px-8 font-black text-white backdrop-blur transition-all hover:bg-white/15 active:scale-95"
              >
                <Link href="/jobs">Browse jobs</Link>
              </Button>
            </div>
          </>
        );
    }
  };

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured opportunities on Chapel Hill"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          goTo(index - 1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          goTo(index + 1);
        }
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
      className="relative isolate w-full overflow-hidden bg-[#06141b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-300"
    >
      {/* Stage: rotating photography, scrim and ambient light */}
      <div className="relative flex min-h-[560px] flex-col justify-center overflow-hidden py-12 sm:min-h-[640px] sm:py-24 lg:min-h-[700px]">
        <AnimatePresence initial={false}>
          <motion.div
            key={slide.id}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 1.2, ease: 'easeOut' }}
          >
            <Image
              src={slide.image}
              alt=""
              fill
              priority={index === 0}
              sizes="100vw"
              className="object-cover"
            />
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 z-10 bg-gradient-to-b from-[#04121a]/90 via-[#04121a]/75 to-[#04121a]/95" />
        <div className="absolute inset-0 z-10 bg-[radial-gradient(circle_at_20%_20%,rgba(52,211,153,0.18),transparent_45%),radial-gradient(circle_at_80%_70%,rgba(56,189,248,0.14),transparent_45%)]" />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 opacity-[0.12]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.55) 1px, transparent 0)',
            backgroundSize: '34px 34px',
          }}
        />

        {/* Copy */}
        <div className="relative z-20 mx-auto w-full max-w-5xl px-6 text-center sm:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={slide.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: reduceMotion ? 0 : 0.55, ease: 'easeOut' }}
              className="flex flex-col items-center space-y-4 sm:space-y-6"
            >
              <span className="inline-flex items-center gap-2 rounded-[6%] border border-emerald-300/30 bg-emerald-300/10 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.22em] text-emerald-200 backdrop-blur">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {slide.eyebrow}
              </span>
              <h1 className="font-headline text-3xl font-black leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-7xl">
                {slide.title}{' '}
                <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-white bg-clip-text text-transparent">
                  {slide.accent}
                </span>
              </h1>
              <p className="max-w-2xl text-sm font-bold text-white/80 sm:text-xl">
                {slide.description}
              </p>
              <div className="w-full">{renderBody()}</div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Desktop arrows */}
        <button
          type="button"
          onClick={() => goTo(index - 1)}
          aria-label="Previous slide"
          className="absolute left-5 top-1/2 z-30 hidden -translate-y-1/2 rounded-[6%] border border-white/20 bg-white/10 p-3 text-white backdrop-blur transition hover:-translate-x-0.5 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:block"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => goTo(index + 1)}
          aria-label="Next slide"
          className="absolute right-5 top-1/2 z-30 hidden -translate-y-1/2 rounded-[6%] border border-white/20 bg-white/10 p-3 text-white backdrop-blur transition hover:translate-x-0.5 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:block"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Dot navigation with live progress */}
        <div className="absolute bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2" role="group" aria-label="Choose a slide">
          {slides.map((item, itemIndex) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goTo(itemIndex)}
              aria-label={`Show slide ${itemIndex + 1}: ${item.title} ${item.accent}`}
              aria-current={index === itemIndex}
              className={cn(
                'relative h-1.5 overflow-hidden rounded-[6%] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70',
                index === itemIndex ? 'w-10 bg-white/30' : 'w-2.5 bg-white/40 hover:bg-white/70',
              )}
            >
              {index === itemIndex && (
                <motion.span
                  key={`${slide.id}-${paused}`}
                  className="absolute inset-0 origin-left rounded-[6%] bg-emerald-300"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: paused || reduceMotion ? 0 : 1 }}
                  transition={{ duration: reduceMotion ? 0 : SLIDE_DURATION / 1000, ease: 'linear' }}
                />
              )}
            </button>
          ))}
        </div>

        <a
          href="#home-sections"
          className="absolute bottom-6 left-6 z-30 hidden flex-col items-center gap-1 text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white xl:flex"
          aria-label="Scroll down to browse jobs"
        >
          <span className="text-[10px] font-semibold uppercase tracking-widest">Scroll to explore</span>
          <ChevronDown className="h-4 w-4 animate-bounce motion-reduce:animate-none" aria-hidden="true" />
        </a>
      </div>

      {/* Live jobs rail */}
      <div className="relative z-20 border-t border-white/10 bg-white/[0.04] backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 py-5 lg:px-12">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-emerald-300">
                Live now
              </p>
              <h2 className="text-lg font-black text-white sm:text-xl">Fresh roles, right now</h2>
            </div>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1.5 rounded-[6%] border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              Browse all roles
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {jobs.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/75">
              New roles are added regularly.
            </p>
          ) : (
            <div className="live-rail-mask relative overflow-hidden py-1">
              <div className="live-rail-track flex w-max gap-0">
                {[0, 1].flatMap((copy) =>
                  jobs.map((job) => {
                    const logoUrl = companyLogoUrl(job.company?.logo ?? '');
                    return (
                      <Link
                        key={`${job.id}-${copy}`}
                        href={`/jobs/${job.id}`}
                        tabIndex={copy === 1 ? -1 : 0}
                        aria-hidden={copy === 1 ? true : undefined}
                        className="group mr-3 w-[260px] shrink-0 rounded-2xl border border-white/10 bg-white/[0.06] p-4 transition duration-300 hover:-translate-y-1 hover:border-emerald-300/50 hover:bg-white/[0.11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                      >
                        <div className="flex items-center gap-3">
                          {logoUrl ? (
                            <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-white/95 ring-1 ring-white/20">
                              <Image
                                src={logoUrl}
                                alt={`${job.company?.name ?? 'Company'} logo`}
                                fill
                                sizes="40px"
                                unoptimized
                                className="object-contain p-1"
                              />
                            </span>
                          ) : (
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-300/30 to-sky-300/20 text-sm font-black text-emerald-100 ring-1 ring-white/15">
                              {job.company?.name?.slice(0, 2).toUpperCase() || 'CH'}
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-black text-white">{job.title}</span>
                            <span className="block truncate text-xs text-white/60">{job.company?.name}</span>
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-white/70">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            {job.location}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{job.type}</span>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                          <span className="truncate text-xs font-bold text-emerald-300">{job.salaryRange}</span>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-white/60 transition group-hover:translate-x-0.5 group-hover:text-white"
                            aria-hidden="true"
                          />
                        </div>
                      </Link>
                    );
                  }),
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
