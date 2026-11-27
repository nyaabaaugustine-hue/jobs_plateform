'use client';

import { useState, useEffect } from 'react';
import { DUMMY_JOBS, DUMMY_APPLICANTS } from '@/lib/data';
import type { Job } from '@/lib/types';
import { Card, CardContent, CardHeader, CardFooter, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal, PlusCircle, Users, MapPin, Clock, Upload, Download, CheckCircle2, Clock3 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { exportToCsv } from '@/lib/csv';
import { useDataTable, type SortAccessors } from '@/hooks/use-data-table';
import { SortSelect, TablePagination } from '@/components/shared/data-table-controls';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { SearchInput } from '@/components/shared/search-input';
import { NoResults } from '@/components/shared/no-results';
import { Checkbox } from '@/components/ui/checkbox';
import { BulkSelectionBar } from '@/components/shared/bulk-selection-bar';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

const getJobStatus = (postedDate: string): 'Active' | 'Expired' => {
  const daysSincePosted =
    (new Date().getTime() - new Date(postedDate).getTime()) / (1000 * 3600 * 24);
  return daysSincePosted > 30 ? 'Expired' : 'Active';
};

const JOB_SORT_OPTIONS = [
  { key: 'title', label: 'Title' },
  { key: 'company', label: 'Company' },
  { key: 'applicants', label: 'Applicants' },
  { key: 'postedDate', label: 'Posted date' },
];

const JOB_SORT_ACCESSORS: SortAccessors<Job> = {
  title: (job) => job.title,
  company: (job) => job.company.name,
  applicants: (job) => DUMMY_APPLICANTS.filter((app) => app.jobId === job.id).length,
  postedDate: (job) => new Date(job.postedDate).getTime(),
};

const CardSkeleton = () => (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </CardHeader>
      <CardContent className="space-y-4 pt-6">
        <Separator />
        <div className="flex justify-between items-center pt-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-8" />
        </div>
         <div className="flex justify-between items-center">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-16" />
        </div>
         <div className="flex justify-between items-center">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
        </div>
      </CardContent>
      <CardFooter className="border-t pt-4">
        <Skeleton className="h-10 w-full" />
      </CardFooter>
    </Card>
);

const AdminJobCard = ({
  job,
  onDelete,
  selected,
  onToggleSelected,
}: {
  job: Job;
  onDelete: (jobId: string) => void;
  selected: boolean;
  onToggleSelected: (checked: boolean) => void;
}) => {
  const { toast } = useToast();
  const [status, setStatus] = useState<string | null>(null);
  const [postedAt, setPostedAt] = useState<string | null>(null);
  const applicantCount = DUMMY_APPLICANTS.filter(app => app.jobId === job.id).length;

  useEffect(() => {
    setStatus(getJobStatus(job.postedDate));
    setPostedAt(formatDistanceToNow(new Date(job.postedDate), { addSuffix: true }));
  }, [job.postedDate]);

  if (status === null || postedAt === null) {
    return <CardSkeleton />;
  }

  const StatusIcon = status === 'Active' ? CheckCircle2 : Clock3;

  return (
    <Card className={cn('flex flex-col transition-all duration-300 hover:shadow-elev-3 hover:-translate-y-1', selected && 'ring-2 ring-primary/40')}>
      <CardHeader>
        <div className="flex justify-between items-start gap-2">
            <div className="flex min-w-0 items-start gap-2">
                <Checkbox
                  checked={selected}
                  onCheckedChange={(checked) => onToggleSelected(checked === true)}
                  aria-label={`Select ${job.title}`}
                  className="mt-1"
                />
                <div className="min-w-0">
                  <CardTitle className="text-lg leading-tight hover:text-primary"><Link href={`/jobs/${job.id}`}>{job.title}</Link></CardTitle>
                  <CardDescription className="pt-1">{job.company.name}</CardDescription>
                </div>
            </div>
            <Badge variant={status === 'Active' ? 'success' : 'warning'} className="shrink-0 font-semibold">
              <StatusIcon className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              {status}
            </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-grow space-y-3 pt-0">
        <Separator />
        <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground flex items-center gap-2"><Users className="h-4 w-4" /> Applicants</span>
            <span className="font-semibold">{applicantCount}</span>
        </div>
        <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground flex items-center gap-2"><MapPin className="h-4 w-4" /> Location</span>
            <span className="font-semibold">{job.location}</span>
        </div>
        <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground flex items-center gap-2"><Clock className="h-4 w-4" /> Posted</span>
            <span className="font-semibold">{postedAt}</span>
        </div>
      </CardContent>
      <CardFooter className="border-t pt-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="w-full">
                <MoreHorizontal className="mr-2 h-4 w-4" />
                Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild><Link href={`/jobs/${job.id}`}>View Job</Link></DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast({ title: 'Feature not implemented', description: 'This would open an editor for the job.' })}>Edit Job</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => onDelete(job.id)}>Delete Job</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
      </CardFooter>
    </Card>
  );
};

export default function AdminJobsPage() {
  const { toast } = useToast();
  const [jobs, setJobs] = useState<Job[]>(DUMMY_JOBS);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[]>([]);
  const debouncedSearchTerm = useDebouncedValue(searchTerm);

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
  };

  const confirmDelete = () => {
    const count = confirmDeleteIds.length;
    setJobs(prevJobs => prevJobs.filter(j => !confirmDeleteIds.includes(j.id)));
    setSelectedIds(current => current.filter(id => !confirmDeleteIds.includes(id)));
    toast({
      title: count === 1 ? 'Job Deleted' : `${count} Jobs Deleted`,
      description: 'The selected jobs have been removed from the platform.',
      variant: 'destructive',
    });
    setConfirmDeleteIds([]);
  };

  const filteredJobs = jobs
    .filter(job =>
      job.title.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
      job.company.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase())
    )
    .filter(job => statusFilter === 'all' || getJobStatus(job.postedDate).toLowerCase() === statusFilter);

  const table = useDataTable({
    rows: filteredJobs,
    sortAccessors: JOB_SORT_ACCESSORS,
    defaultSortKey: 'postedDate',
    defaultSortDirection: 'desc',
    resetKey: `${debouncedSearchTerm}|${statusFilter}`,
  });

  const handleExport = () => {
    exportToCsv('jobs', table.sortedRows.map((job) => ({
      Title: job.title,
      Company: job.company.name,
      Location: job.location,
      Type: job.type,
      'Experience Level': job.experienceLevel,
      'Salary Range': job.salaryRange,
      Applicants: DUMMY_APPLICANTS.filter((app) => app.jobId === job.id).length,
      Status: getJobStatus(job.postedDate),
      'Posted Date': job.postedDate,
    })));
    toast({
      title: 'Export complete',
      description: `${table.sortedRows.length} job(s) exported to CSV.`,
      variant: 'vibrant',
    });
  };

  const pageIds = table.pageRows.map(job => job.id);
  const selectedOnPage = pageIds.filter(id => selectedIds.includes(id));
  const selectAllChecked =
    pageIds.length > 0 && selectedOnPage.length === pageIds.length
      ? true
      : selectedOnPage.length > 0
        ? ('indeterminate' as const)
        : false;

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(current =>
      checked
        ? Array.from(new Set([...current, ...pageIds]))
        : current.filter(id => !pageIds.includes(id)),
    );
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds(current =>
      checked ? Array.from(new Set([...current, id])) : current.filter(item => item !== id),
    );
  };

  const selectedJobs = jobs.filter(job => selectedIds.includes(job.id));

  const exportSelected = () => {
    exportToCsv('selected-jobs', selectedJobs.map(job => ({
      Title: job.title,
      Company: job.company.name,
      Location: job.location,
      Status: getJobStatus(job.postedDate),
    })));
    toast({
      title: 'Export complete',
      description: `${selectedJobs.length} selected job(s) exported to CSV.`,
      variant: 'vibrant',
    });
  };

  return (
    <div className="space-y-8">
       <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-3xl font-bold">Job Management</h1>
          <p className="text-muted-foreground">Manage all jobs on the platform.</p>
        </div>
        <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExport} disabled={table.total === 0}><Download className="mr-2 h-4 w-4" /> Export CSV</Button>
            <Button variant="outline" onClick={() => toast({ title: 'Importing Jobs...', description: 'This would open a file upload dialog.' })}><Upload className="mr-2 h-4 w-4" /> Import</Button>
            <Button asChild>
            <Link href="/employer/jobs/new">
                <PlusCircle className="mr-2 h-4 w-4" />
                Add New Job
            </Link>
            </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
           <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
             <SearchInput
                placeholder="Search by job title or company..."
                className="max-w-sm"
                aria-label="Search jobs"
                value={searchTerm}
                onValueChange={setSearchTerm}
              />
             <div className="flex flex-wrap items-center gap-3">
               <SortSelect
                 options={JOB_SORT_OPTIONS}
                 sortKey={table.sortKey}
                 sortDirection={table.sortDirection}
                 onSortChange={table.setSort}
               />
               <Select value={statusFilter} onValueChange={setStatusFilter}>
                 <SelectTrigger className="w-[160px]">
                   <SelectValue placeholder="Filter by status" />
                 </SelectTrigger>
                 <SelectContent>
                   <SelectItem value="all">All Statuses</SelectItem>
                   <SelectItem value="active">Active</SelectItem>
                   <SelectItem value="expired">Expired</SelectItem>
                 </SelectContent>
               </Select>
             </div>
          </div>
        </CardHeader>
      </Card>
      
      {pageIds.length > 0 && (
        <div className="flex items-center gap-2">
          <Checkbox
            checked={selectAllChecked}
            onCheckedChange={(checked) => toggleSelectAll(checked === true)}
            aria-label="Select all jobs on this page"
          />
          <label className="text-sm text-muted-foreground">Select all jobs on this page</label>
        </div>
      )}

      <BulkSelectionBar
        selectedCount={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={[
          { label: 'Export selected', onClick: exportSelected, disabled: selectedJobs.length === 0 },
          { label: 'Delete selected', onClick: () => setConfirmDeleteIds([...selectedIds]), variant: 'destructive' },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {table.pageRows.map((job) => (
          <AdminJobCard
            key={job.id}
            job={job}
            onDelete={(jobId) => setConfirmDeleteIds([jobId])}
            selected={selectedIds.includes(job.id)}
            onToggleSelected={(checked) => toggleSelect(job.id, checked)}
          />
        ))}
        {filteredJobs.length === 0 && (
          <Card className="md:col-span-2 lg:col-span-3">
              <CardContent>
                  <NoResults message="No jobs match these filters." onReset={resetFilters} />
              </CardContent>
          </Card>
        )}
      </div>

      <TablePagination
        page={table.page}
        pageCount={table.pageCount}
        pageSize={table.pageSize}
        total={table.total}
        rangeStart={table.rangeStart}
        rangeEnd={table.rangeEnd}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        itemLabel="Jobs"
      />

      <ConfirmDialog
        open={confirmDeleteIds.length > 0}
        onOpenChange={(open) => { if (!open) setConfirmDeleteIds([]); }}
        title={confirmDeleteIds.length === 1 ? 'Delete this job?' : `Delete ${confirmDeleteIds.length} jobs?`}
        description="This removes the listing from the platform. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
