'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { SearchInput } from '@/components/shared/search-input';

export const JOB_TYPES = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Volunteer',
  'Remote',
] as const;

export type JobBoardParams = {
  keyword: string;
  location: string;
  types: string;
  salary: string;
  experience: string;
  datePosted: string;
  sort: string;
  view: string;
  page: string;
  pageSize: string;
};

/** Defaults double as the source of truth for which params appear in the URL. */
export const JOB_BOARD_DEFAULTS: JobBoardParams = {
  keyword: '',
  location: '',
  types: '',
  salary: '0',
  experience: '',
  datePosted: '',
  sort: 'postedDate:desc',
  view: 'grid',
  page: '1',
  pageSize: '10',
};

/**
 * Radix Select reserves the empty string, so "no filter" needs a sentinel that
 * is mapped back to '' before it reaches the URL.
 */
const ANY_VALUE = 'any';

type JobFiltersProps = {
  values: JobBoardParams;
  onChange: (patch: Partial<JobBoardParams>) => void;
  onReset: () => void;
  idPrefix?: string;
};

export default function JobFilters({
  values,
  onChange,
  onReset,
  idPrefix = 'desktop',
}: JobFiltersProps) {
  const selectedTypes = values.types ? values.types.split(',') : [];
  const salary = Number(values.salary) || 0;

  const activeCount =
    (values.keyword ? 1 : 0) +
    (values.location ? 1 : 0) +
    selectedTypes.length +
    (salary > 0 ? 1 : 0) +
    (values.experience ? 1 : 0) +
    (values.datePosted ? 1 : 0);

  const toggleType = (type: string, checked: boolean) => {
    const next = checked
      ? [...selectedTypes, type]
      : selectedTypes.filter((item) => item !== type);
    onChange({ types: next.join(','), page: '1' });
  };

  return (
    <Card className="shadow-elev-1">
      <CardHeader className="gap-1 border-b p-4 pb-3">
        <CardTitle className="flex items-center justify-between gap-2 text-base font-semibold">
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            Filters
          </span>
          {activeCount > 0 && (
            <Badge
              variant="secondary"
              className="border border-border px-2 py-0.5 text-[11px] font-semibold"
              aria-label={`${activeCount} active filter${activeCount === 1 ? '' : 's'}`}
            >
              {activeCount}
            </Badge>
          )}
        </CardTitle>
        <CardDescription className="text-xs">
          Changes apply as you type and are saved in the URL.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 p-4">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-keyword`}>Keyword</Label>
          <SearchInput
            id={`${idPrefix}-keyword`}
            placeholder="Job title, company..."
            aria-label="Filter by keyword"
            value={values.keyword}
            onValueChange={(keyword) => onChange({ keyword, page: '1' })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-location`}>Location</Label>
          <SearchInput
            id={`${idPrefix}-location`}
            placeholder="City, state, zip code..."
            aria-label="Filter by location"
            value={values.location}
            onValueChange={(location) => onChange({ location, page: '1' })}
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Job Type</legend>
          <div className="grid grid-cols-2 gap-x-2">
            {JOB_TYPES.map((type) => {
              const id = `${idPrefix}-${type.toLowerCase()}`;
              return (
                <div key={type} className="flex items-center gap-2">
                  <Checkbox
                    id={id}
                    checked={selectedTypes.includes(type)}
                    onCheckedChange={(checked) => toggleType(type, checked === true)}
                  />
                  <Label
                    htmlFor={id}
                    className="flex min-h-10 flex-1 cursor-pointer items-center text-sm font-normal"
                  >
                    {type}
                  </Label>
                </div>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <Label htmlFor={`${idPrefix}-salary`}>Minimum salary</Label>
            <span className="text-xs font-semibold tabular-nums text-foreground">
              {salary > 0 ? `GH₵${salary}k+` : 'Any'}
            </span>
          </div>
          <Slider
            id={`${idPrefix}-salary`}
            aria-label="Minimum salary in thousands of Ghana cedis"
            value={[salary]}
            max={200}
            step={1}
            onValueChange={([next]) => onChange({ salary: String(next), page: '1' })}
          />
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>Any salary</span>
            <span>GH₵200k+</span>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-experience`}>Experience Level</Label>
          <Select
            value={values.experience || ANY_VALUE}
            onValueChange={(experience) =>
              onChange({ experience: experience === ANY_VALUE ? '' : experience, page: '1' })
            }
          >
            <SelectTrigger id={`${idPrefix}-experience`}>
              <SelectValue placeholder="All levels" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY_VALUE}>All levels</SelectItem>
              <SelectItem value="entry">Entry-level</SelectItem>
              <SelectItem value="mid">Mid-level</SelectItem>
              <SelectItem value="senior">Senior-level</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-date-posted`}>Date Posted</Label>
          <Select
            value={values.datePosted || ANY_VALUE}
            onValueChange={(datePosted) =>
              onChange({ datePosted: datePosted === ANY_VALUE ? '' : datePosted, page: '1' })
            }
          >
            <SelectTrigger id={`${idPrefix}-date-posted`}>
              <SelectValue placeholder="Any time" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY_VALUE}>Any time</SelectItem>
              <SelectItem value="day">Last 24 hours</SelectItem>
              <SelectItem value="week">Last 7 days</SelectItem>
              <SelectItem value="month">Last 30 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>

      <CardFooter className="border-t p-4">
        <Button
          className="w-full min-h-11"
          variant="outline"
          onClick={onReset}
          disabled={activeCount === 0}
        >
          <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
          Reset all filters
        </Button>
      </CardFooter>
    </Card>
  );
}
