'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, MapPin, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const POPULAR_SEARCHES = ['Remote', 'Engineering', 'Internship'];

export default function HeroSearchForm() {
  const router = useRouter();
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');

  const submitSearch = (nextKeyword = keyword, nextLocation = location) => {
    const params = new URLSearchParams();
    const cleanKeyword = nextKeyword.trim();
    const cleanLocation = nextLocation.trim();

    if (cleanKeyword) params.set('keyword', cleanKeyword);
    if (cleanLocation) params.set('location', cleanLocation);

    const query = params.toString();
    router.push(query ? `/jobs?${query}` : '/jobs');
  };

  return (
    <div className="w-full max-w-4xl mx-auto">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
        className="flex flex-col gap-2 rounded-2xl border border-white/50 bg-card/95 p-2 shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 transition-colors focus-within:bg-accent/60">
          <Search className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <label htmlFor="hero-keyword" className="sr-only">
            Job title or keyword
          </label>
          <Input
            id="hero-keyword"
            placeholder="Job title, keyword"
            autoComplete="off"
            className="h-12 border-0 bg-transparent px-0 text-base font-semibold text-foreground placeholder:text-muted-foreground focus-visible:ring-0"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword('')}
              className="rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              aria-label="Clear job title"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="hidden h-9 w-px shrink-0 bg-border sm:block" aria-hidden="true" />

        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 transition-colors focus-within:bg-accent/60">
          <MapPin className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <label htmlFor="hero-location" className="sr-only">
            City or zip code
          </label>
          <Input
            id="hero-location"
            placeholder="City or zip code"
            autoComplete="off"
            className="h-12 border-0 bg-transparent px-0 text-base font-semibold text-foreground placeholder:text-muted-foreground focus-visible:ring-0"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          />
          {location && (
            <button
              type="button"
              onClick={() => setLocation('')}
              className="rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              aria-label="Clear location"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          className="h-12 w-full rounded-xl bg-primary px-8 font-black tracking-wide text-primary-foreground shadow-lg transition-all hover:brightness-110 sm:w-auto"
        >
          Find Jobs
          <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-white/80">
        <span className="font-bold">Popular:</span>
        {POPULAR_SEARCHES.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => {
              setKeyword(term);
              submitSearch(term, location);
            }}
            className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white backdrop-blur transition hover:bg-white/20"
          >
            {term}
          </button>
        ))}
      </div>
    </div>
  );
}
