import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerAuth } from '@/lib/auth-session';
import type { UserRole } from '@/lib/types';
import AdminShell from './admin-shell';

export const dynamic = 'force-dynamic';

// Staff-only surface: keep it out of search results and give the tab a name.
export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

/**
 * Admin area auth rule.
 *
 * `admin` requires a verified Neon Auth session whose Neon Postgres profile is
 * an administrator (`users.role = 'admin'` or a row in `admin_roles`). Anyone
 * else is redirected before the admin shell — and therefore before any admin
 * data — is rendered.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getServerAuth();

  if (!auth) redirect('/login?next=/admin');
  if (!auth.isAdmin) redirect('/dashboard');

  const roles: UserRole[] = ['jobSeeker', 'employer', 'recruiter', 'hiringManager', 'admin'];

  return (
    <AdminShell
      user={{
        name: auth.user.name,
        email: auth.user.email,
        label: 'Administrator',
      }}
      role={auth.role}
      roles={roles}
    >
      {children}
    </AdminShell>
  );
}
