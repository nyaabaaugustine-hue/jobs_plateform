'use client';

import { useEffect, useMemo, useState } from 'react';
import JobCard from '@/components/job-card';
import { Bell, LayoutGrid, List, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import type { Job } from '@/lib/types';
import JobFilters, { JOB_BOARD_DEFAULTS, type JobBoardParams } from '@/components/job-filters';
import { FilterChips, type FilterChip } from '@/components/shared/filter-chips';
import { SortSelect, TablePagination } from '@/components/shared/data-table-controls';
import { NoResults } from '@/components/shared/no-results';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useUrlFilterState } from '@/hooks/use-url-filter-state';

const SORT_OPTIONS = [
  { key: 'postedDate', label: 'Date posted' },
  { key: 'salaryRange', label: 'Salary' },
  { key: 'title', label: 'Title' },
];

const DATE_POSTED_LABELS: Record<string, string> = {
  day: 'Last 24 hours',
  week: 'Last 7 days',
  month: 'Last 30 days',
};

function salaryMax(range: string): number {
  const values = range.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return values.length > 0 ? Math.max(...values) : 0;
}

function matchesExperience(level: string, filter: string): boolean {
  const value = level.toLowerCase();
  if (filter === 'entry') return value.includes('entry') || value.includes('graduate');
  if (filter === 'mid') return value.includes('mid');
  if (filter === 'senior') return value.includes('senior');
  return true;
}

function matchesDatePosted(postedDate: string, filter: string): boolean {
  if (!filter) return true;
  const days = (Date.now() - new Date(postedDate).getTime()) / 86_400_000;
  if (filter === 'day') return days <= 1;
  if (filter === 'week') return days <= 7;
  if (filter === 'month') return days <= 30;
  return true;
}

function sortValue(job: Job, key: string): string | number {
  if (key === 'postedDate') return new Date(job.postedDate).getTime();
  if (key === 'salaryRange') return salaryMax(job.salaryRange);
  if (key === 'title') return job.title.toLowerCase();
  return String((job as unknown as Record<string, unknown>)[key] ?? '').toLowerCase();
}

export default function JobListings({ initialJobs }: { initialJobs: Job[] }) {
  const { values, update, reset } = useUrlFilterState<JobBoardParams>(JOB_BOARD_DEFAULTS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const keyword = useDebouncedValue(values.keyword);
  const location = useDebouncedValue(values.location);

  const filteredJobs = useMemo(() => {
    const selectedTypes = values.types ? values.types.split(',') : [];
    const minSalary = Number(values.salary) || 0;

    const filtered = initialJobs.filter((job) => {
      const haystack = [
        job.title,
        job.company.name,
        job.description,
        ...(job.skills ?? []),
      ].join(' ').toLowerCase();
      if (keyword && !haystack.includes(keyword.toLowerCase())) return false;
      if (location && !job.location.toLowerCase().includes(location.toLowerCase())) return false;
      if (
        selectedTypes.length > 0 &&
        !selectedTypes.some((type) =>
          type === 'Remote'
            ? job.location.toLowerCase().includes('remote') || job.type.toLowerCase().includes('remote')
            : job.type.toLowerCase() === type.toLowerCase(),
        )
      ) {
        return false;
      }
      if (minSalary > 0 && salaryMax(job.salaryRange) < minSalary) return false;
      if (!matchesExperience(job.experienceLevel, values.experience)) return false;
      if (!matchesDatePosted(job.postedDate, values.datePosted)) return false;
      return true;
    });

    const [sortKey = 'postedDate', sortDirection = 'desc'] = values.sort.split(':');
    const direction = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const aValue = sortValue(a, sortKey);
      const bValue = sortValue(b, sortKey);
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return (aValue - bValue) * direction;
      }
      return String(aValue).localeCompare(String(bValue)) * direction;
    });
  }, [initialJobs, keyword, location, values.types, values.salary, values.experience, values.datePosted, values.sort]);

  const pageSize = Math.max(1, Number(values.pageSize) || 10);
  const pageCount = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const page = Math.min(Math.max(1, Number(values.page) || 1), pageCount);
  const pageRows = filteredJobs.slice((page - 1) * pageSize, page * pageSize);
  const rangeStart = filteredJobs.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, filteredJobs.length);
  const view = values.view === 'list' ? 'list' : 'grid';

  useEffect(() => {
    if (Number(values.page) !== page) update({ page: String(page) });
  }, [page, values.page, update]);

  const chips: FilterChip[] = [];
  if (values.keyword) {
    chips.push({
      label: `Keyword: ${values.keyword}`,
      onRemove: () => update({ keyword: '', page: '1' }),
    });
  }
  if (values.location) {
    chips.push({
      label: `Location: ${values.location}`,
      onRemove: () => update({ location: '', page: '1' }),
    });
  }
  for (const type of values.types ? values.types.split(',') : []) {
    chips.push({ label: type, onRemove: () => update({ types: values.types.split(',').filter((item) => item !== type).join(','), page: '1' }) });
  }
  if (Number(values.salary) > 0) {
    chips.push({
      label: `Min salary: GH₵${values.salary}k`,
      onRemove: () => update({ salary: '0', page: '1' }),
    });
  }
  if (values.experience) {
    chips.push({
      label: values.experience === 'entry' ? 'Entry-level' : values.experience === 'mid' ? 'Mid-level' : 'Senior-level',
      onRemove: () => update({ experience: '', page: '1' }),
    });
  }
  if (values.datePosted) {
    chips.push({
      label: `Posted: ${DATE_POSTED_LABELS[values.datePosted] ?? values.datePosted}`,
      onRemove: () => update({ datePosted: '', page: '1' }),
    });
  }

  const [sortKey, sortDirection] = values.sort.split(':') as [
    string,
    'asc' | 'desc',
  ];

  return (
    <>
      <aside
        className="hidden w-80 shrink-0 border-r bg-background p-4 lg:block"
        aria-label="Job filters"
      >
        {/* The panel is taller than most viewports, so it scrolls on its own
            instead of pushing the results column out of sync with it. */}
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto overscroll-contain pr-1">
          <JobFilters
            values={values}
            onChange={(patch) => update(patch)}
            onReset={reset}
            idPrefix="desktop"
          />
        </div>
      </aside>
      <div className="flex-1 p-4 lg:p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-headline text-2xl font-bold">All Jobs</h2>
            <p className="text-muted-foreground" aria-live="polite">
              {filteredJobs.length} job{filteredJobs.length === 1 ? '' : 's'} found
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SortSelect
              options={SORT_OPTIONS}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSortChange={(key, direction) => update({ sort: `${key}:${direction}`, page: '1' })}
            />
            <div className="flex items-center rounded-md border" role="group" aria-label="Job list view">
              <Button
                type="button"
                variant={view === 'grid' ? 'secondary' : 'ghost'}
                size="icon"
                className="h-10 w-10"
                aria-label="Grid view"
                aria-pressed={view === 'grid'}
                onClick={() => update({ view: 'grid' })}
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant={view === 'list' ? 'secondary' : 'ghost'}
                size="icon"
                className="h-10 w-10"
                aria-label="List view"
                aria-pressed={view === 'list'}
                onClick={() => update({ view: 'list' })}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10"
              onClick={() => {
                try {
                  const alerts = JSON.parse(window.localStorage.getItem('chapel-hill-job-alerts') || '[]');
                  const alert = {
                    id: `${Date.now()}`,
                    name: values.keyword || values.location || 'Saved search',
                    keyword: values.keyword || '',
                    location: values.location || '',
                    type: values.types || 'all',
                    createdAt: new Date().toISOString(),
                  };
                  window.localStorage.setItem('chapel-hill-job-alerts', JSON.stringify([alert, ...alerts]));
                } catch {
                  // Storage disabled; ignore.
                }
                window.location.href = '/dashboard/alerts';
              }}
            >
              <Bell className="mr-1.5 h-4 w-4" aria-hidden="true" /> Save search
            </Button>
            <div className="lg:hidden">
              <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="h-11 w-11 rounded-xl" aria-label="Open job filters">
                    <SlidersHorizontal className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-80">
                  <SheetHeader>
                    <SheetTitle>Job Filters</SheetTitle>
                    <SheetDescription>
                      Refine your search to find the perfect job.
                    </SheetDescription>
                  </SheetHeader>
                  <div className="overflow-y-auto py-4">
                    <JobFilters
                      values={values}
                      onChange={(patch) => update(patch)}
                      onReset={reset}
                      idPrefix="mobile"
                    />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>

        <FilterChips chips={chips} onReset={reset} />

        {pageRows.length > 0 ? (
          view === 'grid' ? (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {pageRows.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {pageRows.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          )
        ) : (
          <NoResults message="No jobs match these filters." onReset={reset} />
        )}

        {filteredJobs.length > 0 && (
          <div className="mt-6">
            <TablePagination
              page={page}
              pageCount={pageCount}
              pageSize={pageSize}
              total={filteredJobs.length}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              onPageChange={(next) => update({ page: String(next) })}
              onPageSizeChange={(size) => update({ pageSize: String(size), page: '1' })}
              itemLabel="Jobs"
            />
          </div>
        )}
      </div>
    </>
  );
}
