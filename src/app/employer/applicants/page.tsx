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
  Download,
  FileText,
  MapPin,
  Phone,
  MoreHorizontal,
  User,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  FunnelChart,
  Funnel,
  Tooltip,
  LabelList,
  ResponsiveContainer,
  Cell,
} from 'recharts';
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
type Snapshot = {
  name?: string;
  email?: string;
  headline?: string;
  bio?: string;
  location?: string;
  phone?: string;
  skills?: string[];
  experience?: unknown[];
  education?: unknown[];
};

type TimelineEvent = { at: string; label: string; note?: string };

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
  appliedDate: string;
  resumeName: string | null;
  hasResume: boolean;
  coverLetter?: string;
  profileSnapshot: Snapshot | null;
  timelineEvents: TimelineEvent[];
};

function recordList(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> =>
        item !== null && typeof item === 'object' && !Array.isArray(item))
    : [];
}

function displayText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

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
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantRow | null>(null);
  const [cvBusyId, setCvBusyId] = useState('');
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
            appliedDate: string;
            coverLetter?: string;
            resumeName?: string | null;
            hasResume?: boolean;
            profileSnapshot?: Snapshot | null;
            timelineEvents?: TimelineEvent[];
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
          appliedDate: item.appliedDate,
          resumeName: item.resumeName ?? null,
          hasResume: Boolean(item.hasResume),
          coverLetter: item.coverLetter,
          profileSnapshot: item.profileSnapshot ?? null,
          timelineEvents: item.timelineEvents ?? [],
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

  const handleOpenCv = async (applicant: ApplicantRow) => {
    if (!applicant.hasResume || cvBusyId) return;
    setCvBusyId(applicant.id);
    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified.');
      const response = await fetch(`/api/applications/${applicant.id}/resume`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = (await response.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.url) {
        throw new Error(data?.error ?? 'Could not open the submitted CV.');
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast({
        title: 'Could not open the CV',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setCvBusyId('');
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

  // Stage counts + funnel data for the pipeline board.
  const stageCounts = STATUSES.map((status) => ({
    status,
    count: allApplicants.filter((applicant) => applicant.status === status).length,
  }));
  const funnelData = stageCounts
    .filter((entry) => entry.status !== 'Rejected')
    .map((entry) => ({ name: entry.status, value: entry.count }));
  const funnelColors = ['#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899'];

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
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">All Applicants</h1>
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

      {/* Pipeline board + funnel chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Hiring pipeline</CardTitle>
          <p className="text-sm text-muted-foreground">
            Applicants grouped by stage. Drag-and-drop stage changes coming soon.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {stageCounts.map((entry) => (
              <button
                key={entry.status}
                type="button"
                onClick={() => setStatusFilter(entry.status.toLowerCase())}
                className={cn(
                  'rounded-lg border p-3 text-left transition-colors hover:bg-secondary/50',
                  statusFilter === entry.status.toLowerCase() && 'ring-2 ring-primary',
                )}
              >
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {entry.status}
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{entry.count}</p>
              </button>
            ))}
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <FunnelChart>
                <Tooltip />
                <Funnel dataKey="value" data={funnelData} isAnimationActive>
                  {funnelData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={funnelColors[index % funnelColors.length]} />
                  ))}
                  <LabelList position="right" fill="#64748b" stroke="none" dataKey="name" />
                </Funnel>
              </FunnelChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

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
                         <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                           <FileText className="h-3 w-3" aria-hidden="true" />
                           {applicant.resumeName ?? 'No CV attached'}
                         </p>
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
                            <DropdownMenuItem onSelect={() => setSelectedApplicant(applicant)}>
                              <FileText className="mr-2 h-4 w-4" /> View application
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={!applicant.hasResume || cvBusyId === applicant.id}
                              onSelect={() => void handleOpenCv(applicant)}
                            >
                              <Download className="mr-2 h-4 w-4" />
                              {cvBusyId === applicant.id ? 'Opening CV…' : 'Open submitted CV'}
                            </DropdownMenuItem>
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

      <Dialog
        open={Boolean(selectedApplicant)}
        onOpenChange={(open) => {
          if (!open) setSelectedApplicant(null);
        }}
      >
        <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-2xl">
          {selectedApplicant && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedApplicant.name}</DialogTitle>
                <DialogDescription>
                  {selectedApplicant.email} · Applied for {selectedApplicant.jobTitle}
                  {selectedApplicant.appliedDate
                    ? ` · ${new Date(selectedApplicant.appliedDate).toLocaleDateString()}`
                    : ''}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={cn('font-semibold', getStatusBadgeClass(selectedApplicant.status))}>
                    {selectedApplicant.status}
                  </Badge>
                  {selectedApplicant.hasResume ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleOpenCv(selectedApplicant)}
                      disabled={cvBusyId === selectedApplicant.id}
                    >
                      <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                      {cvBusyId === selectedApplicant.id
                        ? 'Opening…'
                        : selectedApplicant.resumeName ?? 'Open submitted CV'}
                    </Button>
                  ) : (
                    <Badge variant="secondary">No CV attached</Badge>
                  )}
                </div>

                <section className="space-y-2">
                  <h3 className="font-semibold">Profile snapshot</h3>
                  {selectedApplicant.profileSnapshot ? (
                    <div className="space-y-3 rounded-lg border p-4 text-sm">
                      {selectedApplicant.profileSnapshot.headline && (
                        <p className="font-medium text-foreground">{selectedApplicant.profileSnapshot.headline}</p>
                      )}
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
                        {selectedApplicant.profileSnapshot.location && (
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            {selectedApplicant.profileSnapshot.location}
                          </span>
                        )}
                        {selectedApplicant.profileSnapshot.phone && (
                          <span className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            {selectedApplicant.profileSnapshot.phone}
                          </span>
                        )}
                      </div>
                      {selectedApplicant.profileSnapshot.bio && (
                        <p className="whitespace-pre-line text-muted-foreground">
                          {selectedApplicant.profileSnapshot.bio}
                        </p>
                      )}
                      {(selectedApplicant.profileSnapshot.skills ?? []).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {(selectedApplicant.profileSnapshot.skills ?? []).map((skill) => (
                            <Badge key={skill} variant="secondary" className="text-[11px]">{skill}</Badge>
                          ))}
                        </div>
                      )}
                      {recordList(selectedApplicant.profileSnapshot.experience).length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Experience</p>
                          <ul className="mt-1 space-y-2">
                            {recordList(selectedApplicant.profileSnapshot.experience).map((entry, index) => (
                              <li key={`experience-${index}`}>
                                <p className="font-medium text-foreground">
                                  {displayText(entry.title)}
                                  {displayText(entry.company) ? ` · ${displayText(entry.company)}` : ''}
                                </p>
                                {displayText(entry.period) && <p className="text-xs text-muted-foreground">{displayText(entry.period)}</p>}
                                {displayText(entry.description) && (
                                  <p className="mt-1 text-muted-foreground">{displayText(entry.description)}</p>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {recordList(selectedApplicant.profileSnapshot.education).length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Education</p>
                          <ul className="mt-1 space-y-2">
                            {recordList(selectedApplicant.profileSnapshot.education).map((entry, index) => (
                              <li key={`education-${index}`}>
                                <p className="font-medium text-foreground">{displayText(entry.institution)}</p>
                                <p className="text-xs text-muted-foreground">
                                  {[displayText(entry.degree), displayText(entry.period)].filter(Boolean).join(' · ')}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                      This application was submitted before profile snapshots were introduced.
                    </p>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="font-semibold">Cover letter</h3>
                  {selectedApplicant.coverLetter ? (
                    <p className="whitespace-pre-line rounded-lg border bg-secondary/30 p-4 text-sm">
                      {selectedApplicant.coverLetter}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">No cover letter was submitted.</p>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="font-semibold">Status timeline</h3>
                  {selectedApplicant.timelineEvents.length > 0 ? (
                    <ol className="space-y-2 border-l pl-4 text-sm">
                      {selectedApplicant.timelineEvents.map((event, index) => (
                        <li key={`${event.at}-${index}`}>
                          <p className="font-medium">{event.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {event.at ? new Date(event.at).toLocaleString() : ''}
                            {event.note ? ` — ${event.note}` : ''}
                          </p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-muted-foreground">No timeline events yet.</p>
                  )}
                </section>
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline">Close</Button>
                </DialogClose>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
