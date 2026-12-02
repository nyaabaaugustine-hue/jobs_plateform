'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Company } from '@/lib/types';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AlertCircle, Download, Edit, Loader2, MoreHorizontal, PlusCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import Image from 'next/image';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { exportToCsv } from '@/lib/csv';
import { useDataTable, type SortAccessors } from '@/hooks/use-data-table';
import { SortSelect, TablePagination } from '@/components/shared/data-table-controls';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { SearchInput } from '@/components/shared/search-input';
import { NoResults } from '@/components/shared/no-results';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type AdminCompany = Company & {
  subscriptionTier?: 'basic' | 'pro' | 'enterprise';
};

const COMPANY_SORT_OPTIONS = [
  { key: 'name', label: 'Name' },
  { key: 'industry', label: 'Industry' },
  { key: 'activeJobs', label: 'Active jobs' },
  { key: 'rating', label: 'Rating' },
];

const COMPANY_SORT_ACCESSORS: SortAccessors<AdminCompany> = {
  name: (company) => company.name,
  industry: (company) => company.industry,
  activeJobs: (company) => company.activeJobs ?? 0,
  rating: (company) => company.rating ?? 0,
};

export default function AdminCompaniesPage() {
  const { toast } = useToast();
  const [companies, setCompanies] = useState<AdminCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const debouncedSearchTerm = useDebouncedValue(searchTerm);

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyIndustry, setNewCompanyIndustry] = useState('');
  const [newCompanyLocation, setNewCompanyLocation] = useState('');
  const [newCompanyWebsite, setNewCompanyWebsite] = useState('');
  const [newCompanyContactEmail, setNewCompanyContactEmail] = useState('');
  const [newCompanyWhatsappNumber, setNewCompanyWhatsappNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<AdminCompany | null>(null);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editCompanyIndustry, setEditCompanyIndustry] = useState('');
  const [editCompanyLocation, setEditCompanyLocation] = useState('');
  const [editCompanyContactEmail, setEditCompanyContactEmail] = useState('');
  const [editCompanyWhatsappNumber, setEditCompanyWhatsappNumber] = useState('');
  const [editCompanyTier, setEditCompanyTier] = useState<'basic' | 'pro' | 'enterprise'>('basic');

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const pendingDeleteCompany = companies.find((c) => c.id === pendingDeleteId);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch('/api/admin/companies', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        items?: AdminCompany[];
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load companies.');
      setCompanies(payload?.items ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load companies.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch('/api/admin/companies', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newCompanyName.trim(),
          industry: newCompanyIndustry.trim(),
          location: newCompanyLocation.trim(),
          website: newCompanyWebsite.trim(),
          contactEmail: newCompanyContactEmail.trim(),
          whatsappNumber: newCompanyWhatsappNumber.trim(),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        item?: AdminCompany;
      } | null;
      if (!response.ok || !payload?.item) throw new Error(payload?.error ?? 'Could not add company.');

      setCompanies((prev) => [payload.item!, ...prev]);
      toast({
        title: 'Company Added',
        description: `${payload.item.name} has been saved.`,
        variant: 'vibrant',
      });
      setIsCreateDialogOpen(false);
      setNewCompanyName('');
      setNewCompanyIndustry('');
      setNewCompanyLocation('');
      setNewCompanyWebsite('');
      setNewCompanyContactEmail('');
      setNewCompanyWhatsappNumber('');
    } catch (error) {
      toast({
        title: 'Failed to create company',
        description: error instanceof Error ? error.message : 'Could not add company.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditDialog = (company: AdminCompany) => {
    setEditingCompany(company);
    setEditCompanyName(company.name);
    setEditCompanyIndustry(company.industry);
    setEditCompanyLocation(company.location);
    setEditCompanyContactEmail(company.contactEmail ?? '');
    setEditCompanyWhatsappNumber(company.whatsappNumber ?? '');
    setEditCompanyTier(company.subscriptionTier ?? 'basic');
    setIsEditDialogOpen(true);
  };

  const handleUpdateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany) return;
    setSubmitting(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/admin/companies/${editingCompany.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: editCompanyName.trim(),
          industry: editCompanyIndustry.trim(),
          location: editCompanyLocation.trim(),
          contactEmail: editCompanyContactEmail.trim(),
          whatsappNumber: editCompanyWhatsappNumber.trim(),
          subscriptionTier: editCompanyTier,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        item?: AdminCompany;
      } | null;
      if (!response.ok || !payload?.item) throw new Error(payload?.error ?? 'Could not update company.');

      setCompanies((prev) => prev.map((c) => (c.id === editingCompany.id ? { ...c, ...payload.item } : c)));
      toast({
        title: 'Company Updated',
        description: `${payload.item.name} has been updated.`,
        variant: 'vibrant',
      });
      setIsEditDialogOpen(false);
      setEditingCompany(null);
    } catch (error) {
      toast({
        title: 'Update failed',
        description: error instanceof Error ? error.message : 'Could not update company.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCompany = async (companyId: string) => {
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/admin/companies/${companyId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Could not delete company.');

      setCompanies((prev) => prev.filter((c) => c.id !== companyId));
      toast({ title: 'Company Deleted', variant: 'destructive' });
    } catch (error) {
      toast({
        title: 'Delete failed',
        description: error instanceof Error ? error.message : 'Could not delete company.',
        variant: 'destructive',
      });
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setTierFilter('all');
  };

  const filteredCompanies = companies
    .filter((company) => company.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()))
    .filter((company) => tierFilter === 'all' || (company.subscriptionTier ?? 'basic') === tierFilter);

  const table = useDataTable({
    rows: filteredCompanies,
    sortAccessors: COMPANY_SORT_ACCESSORS,
    defaultSortKey: 'name',
    resetKey: `${debouncedSearchTerm}|${tierFilter}`,
  });

  const handleExport = () => {
    exportToCsv(
      'companies',
      table.sortedRows.map((company) => ({
        Name: company.name,
        Industry: company.industry,
        Location: company.location,
        Website: company.website,
        'Contact Email': company.contactEmail ?? '',
        'WhatsApp Number': company.whatsappNumber ?? '',
        Tier: company.subscriptionTier ?? 'basic',
        'Active Jobs': company.activeJobs ?? 0,
        Rating: company.rating ?? 0,
      })),
    );
    toast({
      title: 'Export complete',
      description: `${table.sortedRows.length} company/companies exported to CSV.`,
      variant: 'vibrant',
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Company Management</h1>
          <p className="text-sm text-muted-foreground">Manage employer organizations persisted in Postgres.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={table.total === 0}>
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-primary">
                <PlusCircle className="mr-2 h-4 w-4" />
                Add New Company
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <form onSubmit={handleCreateCompany}>
                <DialogHeader>
                  <DialogTitle>Add New Company</DialogTitle>
                  <DialogDescription>Create a new company record in Postgres.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Company Name</Label>
                    <Input id="name" value={newCompanyName} onChange={(e) => setNewCompanyName(e.target.value)} required />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="industry">Industry</Label>
                      <Input id="industry" value={newCompanyIndustry} onChange={(e) => setNewCompanyIndustry(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="location">Location</Label>
                      <Input id="location" value={newCompanyLocation} onChange={(e) => setNewCompanyLocation(e.target.value)} required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="website">Website (optional)</Label>
                    <Input id="website" value={newCompanyWebsite} onChange={(e) => setNewCompanyWebsite(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="new-contact-email">Contact email (optional)</Label>
                      <Input id="new-contact-email" type="email" placeholder="careers@company.com" value={newCompanyContactEmail} onChange={(e) => setNewCompanyContactEmail(e.target.value)} />
                      <p className="text-xs text-muted-foreground">Powers the public Email button.</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-whatsapp">WhatsApp number (optional)</Label>
                      <Input id="new-whatsapp" placeholder="+233 24 000 0000" value={newCompanyWhatsappNumber} onChange={(e) => setNewCompanyWhatsappNumber(e.target.value)} />
                      <p className="text-xs text-muted-foreground">Powers the public WhatsApp button.</p>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="outline">Cancel</Button>
                  </DialogClose>
                  <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Add Company'}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Companies unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => void loadCompanies()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
            <SearchInput
              placeholder="Search by company name..."
              className="max-w-sm"
              aria-label="Search companies"
              value={searchTerm}
              onValueChange={setSearchTerm}
            />
            <div className="flex flex-wrap items-center gap-3">
              <SortSelect
                options={COMPANY_SORT_OPTIONS}
                sortKey={table.sortKey}
                sortDirection={table.sortDirection}
                onSortChange={table.setSort}
              />
              <Select value={tierFilter} onValueChange={setTierFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by plan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Plans</SelectItem>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading companies...</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {table.pageRows.map((company) => {
              const logo = PlaceHolderImages.find((p) => p.id === company.logo);
              const logoSrc = logo?.imageUrl || (company.logo?.startsWith('http') ? company.logo : undefined);
              return (
                <Card key={company.id} className="flex flex-col transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        {logoSrc && (
                          <Image src={logoSrc} alt={company.name} width={56} height={56} className="rounded-lg border p-1 bg-white object-contain" />
                        )}
                        <div>
                          <CardTitle className="text-xl">{company.name}</CardTitle>
                          <CardDescription>{company.industry} • {company.location}</CardDescription>
                        </div>
                      </div>
                      <Badge variant="outline" className="capitalize">{company.subscriptionTier ?? 'basic'}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 space-y-4">
                    <Separator />
                    <div className="grid grid-cols-2 text-center">
                      <div>
                        <p className="text-2xl font-bold">{company.activeJobs ?? 0}</p>
                        <p className="text-xs text-muted-foreground">Active Jobs</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{company.rating ? `${company.rating}.0` : '—'}</p>
                        <p className="text-xs text-muted-foreground">Avg. Rating</p>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="flex justify-between items-center bg-secondary/30 p-3">
                    <Button variant="link" asChild className="p-0 h-auto">
                      <Link href={`/companies/${company.id}`}>View Profile</Link>
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleOpenEditDialog(company)}>
                          <Edit className="mr-2 h-4 w-4" /> Edit Details
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => setPendingDeleteId(company.id)}>
                          Delete Company
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          {filteredCompanies.length === 0 && (
            <Card>
              <CardContent>
                <NoResults message="No companies match these filters." onReset={resetFilters} />
              </CardContent>
            </Card>
          )}

          <TablePagination
            page={table.page}
            pageCount={table.pageCount}
            pageSize={table.pageSize}
            total={table.total}
            rangeStart={table.rangeStart}
            rangeEnd={table.rangeEnd}
            onPageChange={table.setPage}
            onPageSizeChange={table.setPageSize}
            itemLabel="Companies"
          />
        </>
      )}

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleUpdateCompany}>
            <DialogHeader>
              <DialogTitle>Edit Company Details</DialogTitle>
              <DialogDescription>Update details for {editingCompany?.name}.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">Company Name</Label>
                <Input id="edit-name" value={editCompanyName} onChange={(e) => setEditCompanyName(e.target.value)} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-industry">Industry</Label>
                  <Input id="edit-industry" value={editCompanyIndustry} onChange={(e) => setEditCompanyIndustry(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-location">Location</Label>
                  <Input id="edit-location" value={editCompanyLocation} onChange={(e) => setEditCompanyLocation(e.target.value)} required />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit-contact-email">Contact email</Label>
                  <Input id="edit-contact-email" type="email" value={editCompanyContactEmail} onChange={(e) => setEditCompanyContactEmail(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Shown on the company profile.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-whatsapp">WhatsApp number</Label>
                  <Input id="edit-whatsapp" value={editCompanyWhatsappNumber} onChange={(e) => setEditCompanyWhatsappNumber(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Use international format.</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-tier">Subscription Tier</Label>
                <Select value={editCompanyTier} onValueChange={(v) => setEditCompanyTier(v as 'basic' | 'pro' | 'enterprise')}>
                  <SelectTrigger id="edit-tier">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="basic">Basic</SelectItem>
                    <SelectItem value="pro">Pro</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save Changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        title={pendingDeleteCompany ? `Delete ${pendingDeleteCompany.name}?` : 'Delete company?'}
        description="This removes the company and its associated listings from Postgres."
        confirmLabel="Delete company"
        destructive
        onConfirm={() => {
          if (pendingDeleteId) void handleDeleteCompany(pendingDeleteId);
        }}
      />
    </div>
  );
}
