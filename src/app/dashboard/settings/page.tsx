'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';

type NotificationPrefs = {
  emailApplications: boolean;
  emailMessages: boolean;
  emailJobAlerts: boolean;
  emailMarketing: boolean;
};

const DEFAULT_PREFS: NotificationPrefs = {
  emailApplications: true,
  emailMessages: true,
  emailJobAlerts: true,
  emailMarketing: false,
};

export default function SettingsPage() {
  const { toast } = useToast();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [profileData, setProfileData] = useState<Record<string, unknown>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Delete account
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');

        const response = await fetch('/api/users/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const result = (await response.json().catch(() => null)) as {
          error?: string;
          user?: { name?: string | null; email?: string | null; profileData?: unknown };
        } | null;
        if (!response.ok || !result?.user) {
          throw new Error(result?.error ?? 'Could not load your account.');
        }
        if (cancelled) return;
        setEmail(result.user.email ?? '');
        setFullName(result.user.name ?? '');
        const data = (result.user.profileData && typeof result.user.profileData === 'object'
          ? (result.user.profileData as Record<string, unknown>)
          : {}) as Record<string, unknown>;
        setProfileData(data);
        const np = data.notificationPrefs;
        if (np && typeof np === 'object') {
          setPrefs({ ...DEFAULT_PREFS, ...(np as Partial<NotificationPrefs>) });
        }
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Could not load your account.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const savePrefs = async () => {
    setSavingPrefs(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');

      const response = await fetch('/api/users/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fullName || undefined,
          profileData: { ...profileData, notificationPrefs: prefs },
        }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string; user?: { profileData?: unknown } } | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not save notification preferences.');
      if (result?.user?.profileData && typeof result.user.profileData === 'object') {
        setProfileData(result.user.profileData as Record<string, unknown>);
      }
      toast({ title: 'Preferences saved', variant: 'vibrant' });
    } catch (error) {
      toast({
        title: 'Could not save preferences',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const changePassword = async () => {
    if (newPassword.length < 8) {
      toast({ title: 'Password too short', description: 'Use at least 8 characters.', variant: 'destructive' });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: 'Passwords do not match', variant: 'destructive' });
      return;
    }
    setChangingPassword(true);
    try {
      const client = (await getAuthClient()) as {
        changePassword?: (args: { currentPassword: string; newPassword: string }) => Promise<unknown>;
      };
      if (typeof client.changePassword !== 'function') {
        throw new Error('Password changes are not available right now. Please contact support.');
      }
      const result = (await client.changePassword({ currentPassword, newPassword })) as { error?: { message?: string } } | null;
      if (result && result.error) {
        throw new Error(result.error.message ?? 'Could not change your password.');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast({ title: 'Password updated', variant: 'vibrant' });
    } catch (error) {
      toast({
        title: 'Could not change password',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const deleteAccount = async () => {
    if (deleteConfirm.trim().toLowerCase() !== 'delete') {
      toast({ title: 'Type "delete" to confirm', variant: 'destructive' });
      return;
    }
    if (!window.confirm('This permanently deletes your account and all data. Continue?')) return;
    setDeleting(true);
    try {
      const client = (await getAuthClient()) as {
        deleteUser?: () => Promise<unknown>;
        signOut?: (...args: unknown[]) => Promise<unknown>;
      };
      if (typeof client.deleteUser !== 'function') {
        throw new Error('Account deletion is not available right now. Please contact support.');
      }
      const result = (await client.deleteUser()) as { error?: { message?: string } } | null;
      if (result && result.error) {
        throw new Error(result.error.message ?? 'Could not delete your account.');
      }
      try {
        await client.signOut?.();
      } catch {
        // Best-effort sign-out; redirect regardless.
      }
      toast({ title: 'Account deleted' });
      router.push('/');
    } catch (error) {
      toast({
        title: 'Could not delete account',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading settings…</p>;
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-4">
        <DashboardPageHeader title="Settings" description="Manage your account." />
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <p className="font-semibold">Settings couldn&apos;t be loaded</p>
          <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <DashboardPageHeader title="Settings" description="Manage your account, security and notifications." />

      {/* Account */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="settings-email">Email</Label>
            <Input id="settings-email" value={email} disabled readOnly />
            <p className="text-xs text-muted-foreground">
              Email changes are not self-service yet. Contact support to update the address on your account.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-name">Display name</Label>
            <Input
              id="settings-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
            />
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Password</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="settings-current-password">Current password</Label>
            <Input
              id="settings-current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-new-password">New password</Label>
            <Input
              id="settings-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-confirm-password">Confirm new password</Label>
            <Input
              id="settings-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <Button type="button" onClick={() => void changePassword()} disabled={changingPassword}>
            {changingPassword ? 'Updating…' : 'Update password'}
          </Button>
        </CardContent>
      </Card>

      {/* Two-factor */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Two-factor authentication</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Two-factor authentication is managed by our identity provider. Contact support to enable or
            disable it on your account.
          </p>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Notifications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(
            [
              ['emailApplications', 'Application updates', 'Status changes on roles you applied to.'],
              ['emailMessages', 'New messages', 'When someone messages you on the platform.'],
              ['emailJobAlerts', 'Job alerts', 'New roles matching your saved searches.'],
              ['emailMarketing', 'Product updates', 'Occasional news and feature announcements.'],
            ] as const
          ).map(([key, label, description]) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
              </div>
              <Switch
                checked={prefs[key]}
                onCheckedChange={(checked) => setPrefs((current) => ({ ...current, [key]: checked }))}
                aria-label={label}
              />
            </div>
          ))}
          <Button type="button" onClick={() => void savePrefs()} disabled={savingPrefs}>
            {savingPrefs ? 'Saving…' : 'Save preferences'}
          </Button>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-lg text-destructive">Danger zone</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Permanently delete your account and all associated data. This cannot be undone.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="settings-delete-confirm">Type &quot;delete&quot; to confirm</Label>
            <Input
              id="settings-delete-confirm"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="delete"
            />
          </div>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void deleteAccount()}
            disabled={deleting}
          >
            {deleting ? 'Deleting…' : 'Delete account'}
          </Button>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Need help? <Link href="/contact" className="underline hover:text-foreground">Contact support</Link>.
      </p>
    </div>
  );
}
