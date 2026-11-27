import { redirect } from 'next/navigation';
import { getServerAuth } from '@/lib/auth-session';
import type { UserRole } from '@/lib/types';
import DashboardShell from './dashboard-shell';

export const dynamic = 'force-dynamic';

/**
 * Job-seeker area auth rule: any verified Neon Auth user with a Postgres
 * profile. The profile itself is read straight from Neon Postgres.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getServerAuth();

  if (!auth) redirect('/login?next=/dashboard');

  const roles: UserRole[] = auth.isAdmin
    ? ['jobSeeker', 'employer', 'recruiter', 'hiringManager', 'admin']
    : [auth.role];

  return (
    <DashboardShell
      user={{
        name: auth.user.name,
        email: auth.user.email,
      }}
      role={auth.role}
      roles={roles}
    >
      {children}
    </DashboardShell>
  );
}
