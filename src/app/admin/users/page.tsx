'use client';

import { useCallback, useEffect, useState } from 'react';
import type { User, UserRole } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AlertCircle, Download, Loader2, MoreHorizontal, Pencil, User as UserIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { exportToCsv } from '@/lib/csv';
import { useDataTable, type SortAccessors } from '@/hooks/use-data-table';
import { SortSelect, TablePagination } from '@/components/shared/data-table-controls';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { SearchInput } from '@/components/shared/search-input';
import { NoResults } from '@/components/shared/no-results';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type AdminUser = User & {
  companyName?: string;
  createdAt?: string;
};

const USER_SORT_OPTIONS = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'professionalTitle', label: 'Title' },
  { key: 'role', label: 'Role' },
];

const USER_SORT_ACCESSORS: SortAccessors<AdminUser> = {
  name: (user) => user.name,
  email: (user) => user.email,
  professionalTitle: (user) => user.professionalTitle ?? '',
  role: (user) => user.role,
};

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'jobSeeker', label: 'Job Seeker' },
  { value: 'employer', label: 'Employer' },
  { value: 'recruiter', label: 'Recruiter' },
  { value: 'hiringManager', label: 'Hiring Manager' },
  { value: 'admin', label: 'Administrator' },
];

export default function AdminUsersPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const debouncedSearchTerm = useDebouncedValue(searchTerm);

  const [viewingUser, setViewingUser] = useState<AdminUser | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('jobSeeker');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch('/api/admin/users?limit=200', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        items?: AdminUser[];
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load users.');
      setUsers(payload?.items ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openEditDialog = (user: AdminUser) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditTitle(user.professionalTitle ?? '');
    setEditRole(user.role);
  };

  const handleSaveUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: editName.trim(),
          professionalTitle: editTitle.trim(),
          role: editRole,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        item?: AdminUser;
      } | null;
      if (!response.ok || !payload?.item) {
        throw new Error(payload?.error ?? 'Could not update user.');
      }

      setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? { ...u, ...payload.item } : u)));
      toast({
        title: 'User updated',
        description: `${payload.item.name} has been updated.`,
        variant: 'vibrant',
      });
      setEditingUser(null);
    } catch (error) {
      toast({
        title: 'Update failed',
        description: error instanceof Error ? error.message : 'Could not update user.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setRoleFilter('all');
  };

  const filteredUsers = users
    .filter(
      (user) =>
        user.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
        (user.professionalTitle ?? '').toLowerCase().includes(debouncedSearchTerm.toLowerCase()),
    )
    .filter((user) => roleFilter === 'all' || user.role === roleFilter);

  const table = useDataTable({
    rows: filteredUsers,
    sortAccessors: USER_SORT_ACCESSORS,
    defaultSortKey: 'name',
    resetKey: `${debouncedSearchTerm}|${roleFilter}`,
  });

  const handleExport = () => {
    exportToCsv(
      'users',
      table.sortedRows.map((user) => ({
        Name: user.name,
        Email: user.email,
        Role: user.role,
        'Professional Title': user.professionalTitle ?? '',
        Company: user.companyName ?? '',
      })),
    );
    toast({
      title: 'Export complete',
      description: `${table.sortedRows.length} user(s) exported to CSV.`,
      variant: 'vibrant',
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-3xl font-bold">User Management</h1>
          <p className="text-muted-foreground">Inspect accounts and manage platform roles stored in Postgres.</p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={table.total === 0}>
          <Download className="mr-2 h-4 w-4" /> Export CSV
        </Button>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Users unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => void loadUsers()}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
            <SearchInput
              placeholder="Search by name, email, or title..."
              className="max-w-sm"
              aria-label="Search users"
              value={searchTerm}
              onValueChange={setSearchTerm}
            />
            <div className="flex flex-wrap items-center gap-3">
              <SortSelect
                options={USER_SORT_OPTIONS}
                sortKey={table.sortKey}
                sortDirection={table.sortDirection}
                onSortChange={table.setSort}
              />
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  {ROLE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading users...</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {table.pageRows.map((user) => {
              const avatar = PlaceHolderImages.find((p) => p.id === user.avatar);
              const avatarSrc = avatar?.imageUrl || (user.avatar?.startsWith('http') ? user.avatar : undefined);
              return (
                <Card key={user.id} className="flex flex-col text-center items-center p-6 transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                  <Avatar className="w-24 h-24 mb-4 border-4 border-secondary shadow-md">
                    {avatarSrc && <AvatarImage src={avatarSrc} alt={user.name} />}
                    <AvatarFallback className="text-3xl">
                      {user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <p className="font-bold text-lg">{user.name}</p>
                  <p className="text-sm text-muted-foreground mb-3 break-all">{user.email}</p>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Badge variant="secondary">{user.role}</Badge>
                    {user.professionalTitle && <Badge variant="outline">{user.professionalTitle}</Badge>}
                  </div>

                  <div className="mt-6 w-full flex-1 flex flex-col justify-end">
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-4">
                      <span>
                        Joined: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
                      </span>
                      {user.companyName && <span className="truncate max-w-[110px]">{user.companyName}</span>}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-full">
                          <MoreHorizontal className="mr-2 h-4 w-4" />
                          Actions
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => setViewingUser(user)}>
                          <UserIcon className="mr-2 h-4 w-4" /> View Profile
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openEditDialog(user)}>
                          <Pencil className="mr-2 h-4 w-4" /> Edit Role & Title
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </Card>
              );
            })}
          </div>

          {filteredUsers.length === 0 && (
            <Card>
              <CardContent>
                <NoResults message="No users match these filters." onReset={resetFilters} />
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
            itemLabel="Users"
          />
        </>
      )}

      <Dialog open={Boolean(viewingUser)} onOpenChange={(open) => !open && setViewingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{viewingUser?.name}</DialogTitle>
            <DialogDescription>{viewingUser?.email}</DialogDescription>
          </DialogHeader>
          {viewingUser && (
            <div className="space-y-3 text-sm">
              <div><strong>Role:</strong> {viewingUser.role}</div>
              <div><strong>Title:</strong> {viewingUser.professionalTitle || '—'}</div>
              <div><strong>Company:</strong> {viewingUser.companyName || '—'}</div>
              <div><strong>Bio:</strong> {viewingUser.profileData?.bio || '—'}</div>
              <div>
                <strong>Skills:</strong>{' '}
                {viewingUser.profileData?.skills?.length ? viewingUser.profileData.skills.join(', ') : '—'}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingUser)} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <form onSubmit={handleSaveUser}>
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
              <DialogDescription>Update role and profile metadata for {editingUser?.email}.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-user-name">Name</Label>
                <Input id="edit-user-name" value={editName} onChange={(e) => setEditName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-user-title">Professional Title</Label>
                <Input id="edit-user-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-user-role">Role</Label>
                <Select value={editRole} onValueChange={(value) => setEditRole(value as UserRole)}>
                  <SelectTrigger id="edit-user-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
