// From Uiverse.io by emmanuelh-dev - https://uiverse.io/emmanuelh-dev/plastic-rattlesnake-49
// MIT License, Copyright (c) emmanuelh-dev (Emmanuel Hernandez)
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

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

  const submitSearch = (nextKeyword = keyword) => {
    router.push(jobsUrl({ keyword: nextKeyword }));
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
        className="flex w-full items-center justify-center px-2 py-3 sm:p-5"
      >
        <div className="w-full max-w-sm rounded-lg bg-gray-200 p-3 sm:p-5">
          <div className="flex w-full items-stretch">
            <div className="relative flex w-10 shrink-0 items-center justify-center rounded-tl-lg rounded-bl-lg border-r border-gray-200 bg-white p-4 sm:p-5">
              <svg
                viewBox="0 0 20 20"
                aria-hidden="true"
                className="pointer-events-none absolute w-5 fill-gray-500 transition"
              >
                <path d="M16.72 17.78a.75.75 0 1 0 1.06-1.06l-1.06 1.06ZM9 14.5A5.5 5.5 0 0 1 3.5 9H2a7 7 0 0 0 7 7v-1.5ZM3.5 9A5.5 5.5 0 0 1 9 3.5V2a7 7 0 0 0-7 7h1.5ZM9 3.5A5.5 5.5 0 0 1 14.5 9H16a7 7 0 0 0-7-7v1.5Zm3.89 10.45 3.83 3.83 1.06-1.06-3.83-3.83-1.06 1.06ZM14.5 9a5.48 5.48 0 0 1-1.61 3.89l1.06 1.06A6.98 6.98 0 0 0 16 9h-1.5Zm-1.61 3.89A5.48 5.48 0 0 1 9 14.5V16a6.98 6.98 0 0 0 4.95-2.05l-1.06-1.06Z" />
              </svg>
            </div>
            <input
              type="text"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              aria-label="Search jobs"
              autoComplete="off"
              placeholder="Search jobs, companies, or roles"
              className="w-full min-w-0 max-w-[160px] flex-1 bg-white pl-2 text-sm font-semibold text-gray-900 outline-0 sm:text-base"
            />
            <button
              type="submit"
              className="shrink-0 whitespace-nowrap rounded-tr-lg rounded-br-lg bg-blue-500 px-3 py-2 font-semibold text-white transition-colors hover:bg-blue-800 sm:px-4"
            >
              Search
            </button>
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
            className="inline-flex items-center gap-1.5 rounded-[6%] border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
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
