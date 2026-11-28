'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, MapPin, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const DEFAULT_KEYWORDS = ['Engineering', 'Design', 'Internship'];

type PopularFilter = { label: string; params: Record<string, string> };

type HeroSearchFormProps = {
  /** Chips built from real listing categories; falls back to generic terms. */
  popularKeywords?: string[];
  /** Chips built from the locations that actually have open roles. */
  popularLocations?: string[];
};

/** Builds a `/jobs` URL with only the non-empty filters, matching JobListings. */
function jobsUrl(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const clean = value?.trim();
    if (clean) search.set(key, clean);
  }
  const query = search.toString();
  return query ? `/jobs?${query}` : '/jobs';
}

export default function HeroSearchForm({
  popularKeywords = DEFAULT_KEYWORDS,
  popularLocations = [],
}: HeroSearchFormProps) {
  const router = useRouter();
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');

  const submitSearch = (nextKeyword = keyword, nextLocation = location) => {
    router.push(jobsUrl({ keyword: nextKeyword, location: nextLocation }));
  };

  // "Remote" is a job-type filter on /jobs, not a keyword, so it must pass
  // `types=Remote` or the chip returns unrelated results.
  const popular: PopularFilter[] = [
    { label: 'Remote', params: { types: 'Remote' } },
    ...popularKeywords
      .slice(0, 3)
      .map((term) => ({ label: term, params: { keyword: term } })),
    ...popularLocations
      .slice(0, 2)
      .map((term) => ({ label: term, params: { location: term } })),
  ];

  return (
    <div className="mx-auto w-full max-w-4xl">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
        className="rounded-2xl border border-white/60 bg-card/95 p-2 shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)] backdrop-blur-xl"
      >
        <div className="grid gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-stretch sm:gap-0">
          <div className="min-w-0 rounded-xl px-3 py-2 transition-colors hover:bg-accent/40 focus-within:bg-accent/60">
            <label
              htmlFor="hero-keyword"
              className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
            >
              <Search className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Job title or keyword
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="hero-keyword"
                placeholder="e.g. Product designer"
                autoComplete="off"
                className="h-8 border-0 bg-transparent px-0 text-base font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground focus-visible:ring-0"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => setKeyword('')}
                  className="shrink-0 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Clear job title"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="min-w-0 rounded-xl border-t border-border px-3 py-2 transition-colors hover:bg-accent/40 focus-within:bg-accent/60 sm:border-l sm:border-t-0">
            <label
              htmlFor="hero-location"
              className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
            >
              <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              City or zip code
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="hero-location"
                placeholder="e.g. Accra"
                autoComplete="off"
                className="h-8 border-0 bg-transparent px-0 text-base font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground focus-visible:ring-0"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
              />
              {location && (
                <button
                  type="button"
                  onClick={() => setLocation('')}
                  className="shrink-0 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Clear location"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="p-1 sm:pl-2">
            <Button
              type="submit"
              size="lg"
              className="h-12 w-full rounded-xl bg-primary px-8 font-black tracking-wide text-primary-foreground shadow-lg transition-all hover:brightness-110 sm:h-full sm:min-h-12 sm:w-auto"
            >
              Find Jobs
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-white/85">
        <span className="font-bold">Popular:</span>
        {popular.map((item) => (
          <button
            key={`${item.label}-${Object.keys(item.params)[0]}`}
            type="button"
            onClick={() => router.push(jobsUrl(item.params))}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            {item.params.types && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                aria-hidden="true"
              />
            )}
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
