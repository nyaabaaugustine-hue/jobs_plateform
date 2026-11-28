'use client';

import { useState, useEffect } from 'react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertCircle,
  MoreHorizontal,
  User,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { exportToCsv } from '@/lib/csv';
import { useDataTable, type SortAccessors } from '@/hooks/use-data-table';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { SearchInput } from '@/components/shared/search-input';
import { NoResults } from '@/components/shared/no-results';
import { BulkSelectionBar } from '@/components/shared/bulk-selection-bar';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import {
  ColumnVisibilityMenu,
  ExportCsvButton,
  SortableHead,
  TablePagination,
} from '@/components/shared/data-table-controls';

type ApplicantStatus = 'New' | 'Reviewed' | 'Shortlisted' | 'Interview' | 'Offer' | 'Hired' | 'Rejected';

/** One row of `GET /api/applications?scope=company`, shaped for this table. */
type ApplicantRow = {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatar: string | null;
  jobId: string;
  jobTitle: string;
  companyName: string;
  skillMatch: number | null;
  status: ApplicantStatus;
};

const STATUSES: ApplicantStatus[] = [
  'New', 'Reviewed', 'Shortlisted', 'Interview', 'Offer', 'Hired', 'Rejected',
];

const APPLICANT_COLUMNS = [
  { key: 'candidate', label: 'Candidate', required: true },
  { key: 'jobTitle', label: 'Applied For' },
  { key: 'experience', label: 'Experience' },
  { key: 'skillMatch', label: 'Skill Match' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions', required: true },
];

const APPLICANT_SORT_ACCESSORS: SortAccessors<ApplicantRow> = {
  candidate: (applicant) => applicant.name,
  jobTitle: (applicant) => applicant.jobTitle,
  skillMatch: (applicant) => applicant.skillMatch,
  status: (applicant) => applicant.status,
};

const UI_STATUS_BY_DB: Record<string, ApplicantStatus> = {
  APPLIED: 'New',
  UNDER_REVIEW: 'Reviewed',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  HIRED: 'Hired',
  REJECTED: 'Rejected',
};

const DB_STATUS_BY_UI: Record<ApplicantStatus, string> = {
  New: 'APPLIED',
  Reviewed: 'UNDER_REVIEW',
  Shortlisted: 'SHORTLISTED',
  Interview: 'INTERVIEW',
  Offer: 'OFFER',
  Hired: 'HIRED',
  Rejected: 'REJECTED',
};

const getStatusBadgeClass = (status: ApplicantStatus) => {
    switch (status) {
        case 'New': return 'bg-primary/10 text-primary border-primary/20';
        case 'Reviewed': return 'bg-gray-500/10 text-gray-600 border-gray-500/20';
        case 'Shortlisted': return 'bg-yellow-500/10 text-amber-700 border-yellow-500/20';
        case 'Interview': return 'bg-purple-500/10 text-purple-800 border-purple-500/20';
        case 'Offer': return 'bg-orange-500/10 text-orange-600 border-orange-500/20';
        case 'Hired': return 'bg-green-500/10 text-green-800 border-green-500/20';
        case 'Rejected': return 'bg-red-500/10 text-red-700 border-red-500/20';
        default: return 'bg-secondary text-secondary-foreground';
    }
};

const getSkillMatchBadgeClass = (score: number) => {
    if (score > 85) return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20';
    if (score > 70) return 'bg-yellow-500/10 text-amber-700 border-yellow-500/20';
    return 'bg-secondary text-secondary-foreground';
};


export default function ApplicantsPage() {
  const { toast } = useToast();
  const [allApplicants, setAllApplicants] = useState<ApplicantRow[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [jobFilter, setJobFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingIds, setUpdatingIds] = useState<string[]>([]);
  const [reloadCount, setReloadCount] = useState(0);
  const debouncedSearchTerm = useDebouncedValue(searchTerm);

  // Applicants come from Neon Postgres (`GET /api/applications?scope=company`),
  // scoped server-side to the caller's company.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const client = (await getAuthClient()) as {
          getSession: (...args: unknown[]) => Promise<unknown>;
        };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('Your session could not be verified. Please sign in again.');

        const response = await fetch('/api/applications?scope=company', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            throw new Error('Your session has expired or does not have employer access.');
          }
          throw new Error('Could not load applicants. Please try again.');
        }

        const data = (await response.json()) as {
          items?: Array<{
            id: string;
            status: string;
            jobId: string;
            job: { title: string; company: { name: string } };
            applicant: { id: string; name: string; email: string; avatar: string | null } | null;
            skillMatch: number | null;
          }>;
        };

        const rows: ApplicantRow[] = (data.items ?? []).map((item) => ({
          id: item.id,
          userId: item.applicant?.id ?? '',
          name: item.applicant?.name ?? 'Candidate',
          email: item.applicant?.email ?? '',
          avatar: item.applicant?.avatar ?? null,
          jobId: item.jobId,
          jobTitle: item.job?.title ?? 'Role removed',
          companyName: item.job?.company?.name ?? '',
          skillMatch: item.skillMatch ?? null,
          status: UI_STATUS_BY_DB[item.status] ?? 'New',
        }));

        if (!cancelled) setAllApplicants(rows);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Could not load applicants.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  const handleStatusChange = async (applicantId: string, newStatus: ApplicantStatus): Promise<boolean> => {
    setUpdatingIds((current) => [...new Set([...current, applicantId])]);
    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified.');

      const response = await fetch(`/api/applications/${applicantId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: DB_STATUS_BY_UI[newStatus] }),
      });

      if (!response.ok) throw new Error('The server did not save this status change.');
      setAllApplicants((current) =>
        current.map((app) => app.id === applicantId ? { ...app, status: newStatus } : app),
      );
      return true;
    } catch (error) {
      toast({
        title: 'Could not update status',
        description: error instanceof Error ? error.message : 'The change was not saved. Please try again.',
        variant: 'destructive',
      });
      return false;
    } finally {
      setUpdatingIds((current) => current.filter((id) => id !== applicantId));
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setJobFilter('all');
    setStatusFilter('all');
  };

  const filteredApplicants = allApplicants
    .filter(applicant =>
      applicant.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
      applicant.email.toLowerCase().includes(debouncedSearchTerm.toLowerCase())
    )
    .filter(applicant => jobFilter === 'all' || applicant.jobId === jobFilter)
    .filter(applicant => statusFilter === 'all' || applicant.status.toLowerCase() === statusFilter);

  const table = useDataTable({
    rows: filteredApplicants,
    sortAccessors: APPLICANT_SORT_ACCESSORS,
    defaultSortKey: 'candidate',
    resetKey: `${debouncedSearchTerm}|${jobFilter}|${statusFilter}`,
  });

  const handleExport = () => {
    exportToCsv('applicants', table.sortedRows.map((applicant) => ({
      Name: applicant.name,
      Email: applicant.email,
      'Applied For': applicant.jobTitle,
      Company: applicant.companyName,
      'Skill Match': applicant.skillMatch === null ? '' : `${applicant.skillMatch}%`,
      Status: applicant.status,
    })));
    toast({
      title: 'Export complete',
      description: `${table.sortedRows.length} applicant(s) exported to CSV.`,
      variant: 'vibrant',
    });
  };

  const pageIds = table.pageRows.map((applicant) => applicant.id);
  const selectedOnPage = pageIds.filter((id) => selectedIds.includes(id));
  const selectAllChecked =
    pageIds.length > 0 && selectedOnPage.length === pageIds.length
      ? true
      : selectedOnPage.length > 0
        ? ('indeterminate' as const)
        : false;

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds((current) =>
      checked
        ? Array.from(new Set([...current, ...pageIds]))
        : current.filter((id) => !pageIds.includes(id)),
    );
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((current) =>
      checked ? Array.from(new Set([...current, id])) : current.filter((item) => item !== id),
    );
  };

  const selectedApplicants = allApplicants.filter((applicant) => selectedIds.includes(applicant.id));

  const exportSelected = () => {
    exportToCsv('selected-applicants', selectedApplicants.map((applicant) => ({
      Name: applicant.name,
      Email: applicant.email,
      'Applied For': applicant.jobTitle,
      Status: applicant.status,
    })));
    toast({
      title: 'Export complete',
      description: `${selectedApplicants.length} selected applicant(s) exported to CSV.`,
      variant: 'vibrant',
    });
  };

  const rejectSelected = async () => {
    const results = await Promise.all(selectedIds.map((id) => handleStatusChange(id, 'Rejected')));
    const succeeded = results.filter(Boolean).length;
    toast({
      title: succeeded === selectedIds.length ? 'Applicants rejected' : 'Some updates failed',
      description: `${succeeded} of ${selectedIds.length} applicant(s) moved to Rejected.`,
      variant: succeeded === selectedIds.length ? 'vibrant' : 'destructive',
    });
    setSelectedIds([]);
    setIsRejectDialogOpen(false);
  };

  const visibleColumnCount = APPLICANT_COLUMNS.filter(
    (column) => column.required || table.isColumnVisible(column.key),
  ).length + 1;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-headline text-3xl font-bold">All Applicants</h1>
        <p className="text-muted-foreground">Manage all candidates for your job listings.</p>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Applicants could not be loaded</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => setReloadCount((count) => count + 1)}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
             <SearchInput
                placeholder="Search applicants by name or email..."
                className="max-w-sm"
                aria-label="Search applicants"
                value={searchTerm}
                onValueChange={setSearchTerm}
              />
             <div className="flex flex-wrap items-center gap-3">
                <Select value={jobFilter} onValueChange={setJobFilter}>
                   <SelectTrigger className="w-full sm:w-[180px]">
                       <SelectValue placeholder="Filter by job" />
                   </SelectTrigger>
                   <SelectContent>
                       <SelectItem value="all">All Jobs</SelectItem>
                       {Array.from(
                         new Map(allApplicants.map((a) => [a.jobId, a.jobTitle])).entries(),
                       ).map(([jobId, title]) => (
                           <SelectItem key={jobId} value={jobId}>{title}</SelectItem>
                       ))}
                   </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                   <SelectTrigger className="w-full sm:w-[180px]">
                       <SelectValue placeholder="Filter by status" />
                   </SelectTrigger>
                   <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                       {STATUSES.map(status => (
                           <SelectItem key={status} value={status.toLowerCase()}>{status}</SelectItem>
                       ))}
                   </SelectContent>
                </Select>
                <ColumnVisibilityMenu
                  columns={APPLICANT_COLUMNS}
                  isColumnVisible={table.isColumnVisible}
                  onToggle={table.toggleColumn}
                />
                <ExportCsvButton onClick={handleExport} disabled={table.total === 0} />
             </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <BulkSelectionBar
            selectedCount={selectedIds.length}
            onClear={() => setSelectedIds([])}
            actions={[
              { label: 'Export selected', onClick: exportSelected, disabled: selectedApplicants.length === 0 },
              { label: 'Reject selected', onClick: () => setIsRejectDialogOpen(true), variant: 'destructive' },
            ]}
          />
          <Table>
             <TableCaption>
               Showing {table.total} applicant{table.total === 1 ? '' : 's'} matching the current filters.
               Use the column headers to sort.
             </TableCaption>
             <TableHeader className="sticky top-0 z-10 bg-background">
               <TableRow>
                 <TableHead className="w-12" scope="col">
                   <Checkbox
                     checked={selectAllChecked}
                     onCheckedChange={(checked) => toggleSelectAll(checked === true)}
                     aria-label="Select all applicants on this page"
                   />
                 </TableHead>
                 <SortableHead
                   label="Candidate"
                   columnKey="candidate"
                   sortKey={table.sortKey}
                   sortDirection={table.sortDirection}
                   onSort={table.toggleSort}
                 />
                 {table.isColumnVisible('jobTitle') && (
                   <SortableHead
                     label="Applied For"
                     columnKey="jobTitle"
                     sortKey={table.sortKey}
                     sortDirection={table.sortDirection}
                     onSort={table.toggleSort}
                   />
                 )}
                 {table.isColumnVisible('skillMatch') && (
                   <SortableHead
                     label="Skill Match"
                     columnKey="skillMatch"
                     className="text-center"
                     sortKey={table.sortKey}
                     sortDirection={table.sortDirection}
                     onSort={table.toggleSort}
                   />
                 )}
                 {table.isColumnVisible('status') && (
                   <SortableHead
                     label="Status"
                     columnKey="status"
                     sortKey={table.sortKey}
                     sortDirection={table.sortDirection}
                     onSort={table.toggleSort}
                   />
                 )}
                 <TableHead className="text-right" scope="col">Actions</TableHead>
               </TableRow>
             </TableHeader>
             <TableBody>
               {table.pageRows.map((applicant) => {
                 const avatar = applicant.avatar?.startsWith('http')
                   ? { imageUrl: applicant.avatar }
                   : PlaceHolderImages.find((p) => p.id === applicant.avatar);
                 return (
                   <TableRow key={applicant.id} className="hover:bg-secondary/50">
                     <TableCell>
                       <Checkbox
                         checked={selectedIds.includes(applicant.id)}
                         onCheckedChange={(checked) => toggleSelect(applicant.id, checked === true)}
                         aria-label={`Select ${applicant.name}`}
                       />
                     </TableCell>
                     <TableCell>
                       <div className="flex items-center gap-3">
                         <Avatar>
                           {avatar && <AvatarImage src={avatar.imageUrl} alt={applicant.name} />}
                           <AvatarFallback>{applicant.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                         </Avatar>
                         <div>
                           <p className="font-semibold">{applicant.name}</p>
                           <p className="text-sm text-muted-foreground">{applicant.email}</p>
                         </div>
                       </div>
                     </TableCell>
                     {table.isColumnVisible('jobTitle') && (
                       <TableCell>
                         <p className="font-medium">{applicant.jobTitle}</p>
                         <p className="text-xs text-muted-foreground">{applicant.companyName}</p>
                       </TableCell>
                     )}
                     {table.isColumnVisible('skillMatch') && (
                       <TableCell className="text-center">
                         <Badge variant="outline" className={cn('font-semibold', getSkillMatchBadgeClass(applicant.skillMatch ?? 0))}>
                           {applicant.skillMatch === null ? '—' : `${applicant.skillMatch}%`}
                         </Badge>
                       </TableCell>
                     )}
                     {table.isColumnVisible('status') && (
                       <TableCell>
                         <Select
                           value={applicant.status}
                           onValueChange={(newStatus) => void handleStatusChange(applicant.id, newStatus as ApplicantStatus)}
                         >
                           <SelectTrigger disabled={updatingIds.includes(applicant.id)} className={cn("text-xs h-8 font-medium min-w-[120px]", getStatusBadgeClass(applicant.status))}>
                             <SelectValue />
                         </SelectTrigger>
                         <SelectContent>
                             {STATUSES.map(status => (
                                 <SelectItem key={status} value={status}>{status}</SelectItem>
                             ))}
                         </SelectContent>
                        </Select>
                       </TableCell>
                     )}
                     <TableCell className="text-right">
                       <DropdownMenu>
                         <DropdownMenuTrigger asChild>
                           <Button variant="ghost" className="h-8 w-8 p-0">
                             <span className="sr-only">Open menu</span>
                             <MoreHorizontal className="h-4 w-4" />
                           </Button>
                         </DropdownMenuTrigger>
                         <DropdownMenuContent align="end">
                           <DropdownMenuItem asChild>
                             <Link href={`/candidate-profile/${applicant.userId}`}><User className="mr-2" /> View Profile</Link>
                           </DropdownMenuItem>
                         </DropdownMenuContent>
                       </DropdownMenu>
                     </TableCell>
                   </TableRow>
                 );
               })}
                {loading && (
                  <TableRow>
                    <TableCell colSpan={visibleColumnCount} className="py-10 text-center text-muted-foreground">
                      Loading applicants…
                    </TableCell>
                  </TableRow>
                )}
                {!loading && !loadError && table.pageRows.length === 0 && (
                 <TableRow>
                   <TableCell colSpan={visibleColumnCount} className="text-center">
                     <NoResults message="No applicants match these filters." onReset={resetFilters} />
                   </TableCell>
                 </TableRow>
               )}
             </TableBody>
          </Table>
          <TablePagination
            page={table.page}
            pageCount={table.pageCount}
            pageSize={table.pageSize}
            total={table.total}
            rangeStart={table.rangeStart}
            rangeEnd={table.rangeEnd}
            onPageChange={table.setPage}
            onPageSizeChange={table.setPageSize}
          />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={isRejectDialogOpen}
        onOpenChange={setIsRejectDialogOpen}
        title={`Reject ${selectedIds.length} applicant(s)?`}
        description="Their status will be changed to Rejected. This can be undone by changing each status again."
        confirmLabel="Reject selected"
        onConfirm={rejectSelected}
      />
    </div>
  );
}
