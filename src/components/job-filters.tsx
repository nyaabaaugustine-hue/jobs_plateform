'use client';

import { Button } from '@/components/ui/button';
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
import { Filter } from 'lucide-react';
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

  const toggleType = (type: string, checked: boolean) => {
    const next = checked
      ? [...selectedTypes, type]
      : selectedTypes.filter((item) => item !== type);
    onChange({ types: next.join(','), page: '1' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Filter aria-hidden="true" /> Filters</CardTitle>
        <CardDescription>Changes apply as you type and are saved in the URL.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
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
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium">Job Type</legend>
          <div className="space-y-2">
            {JOB_TYPES.map((type) => {
              const id = `${idPrefix}-${type.toLowerCase()}`;
              return (
                <div key={type} className="flex items-center space-x-2">
                  <Checkbox
                    id={id}
                    checked={selectedTypes.includes(type)}
                    onCheckedChange={(checked) => toggleType(type, checked === true)}
                  />
                  <Label htmlFor={id} className="min-h-11 flex items-center">{type}</Label>
                </div>
              );
            })}
          </div>
        </fieldset>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-salary`}>Minimum salary</Label>
          <Slider
            id={`${idPrefix}-salary`}
            value={[salary]}
            max={200}
            step={1}
            onValueChange={([next]) => onChange({ salary: String(next), page: '1' })}
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Any salary</span>
            <span>{salary === 0 ? 'GH₵200k+' : `GH₵${salary}k+`}</span>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-experience`}>Experience Level</Label>
          <Select
            value={values.experience}
            onValueChange={(experience) => onChange({ experience, page: '1' })}
          >
            <SelectTrigger id={`${idPrefix}-experience`}>
              <SelectValue placeholder="All levels" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="entry">Entry-level</SelectItem>
              <SelectItem value="mid">Mid-level</SelectItem>
              <SelectItem value="senior">Senior-level</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-date-posted`}>Date Posted</Label>
          <Select
            value={values.datePosted}
            onValueChange={(datePosted) => onChange({ datePosted, page: '1' })}
          >
            <SelectTrigger id={`${idPrefix}-date-posted`}>
              <SelectValue placeholder="Any time" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Last 24 hours</SelectItem>
              <SelectItem value="week">Last 7 days</SelectItem>
              <SelectItem value="month">Last 30 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
      <CardFooter>
        <Button className="w-full min-h-11" variant="outline" onClick={onReset}>
          Reset all filters
        </Button>
      </CardFooter>
    </Card>
  );
}
