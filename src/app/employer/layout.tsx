import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerAuth } from '@/lib/auth-session';
import type { UserRole } from '@/lib/types';
import EmployerShell from './employer-shell';

export const dynamic = 'force-dynamic';

// Hiring tools are for signed-in employers only: keep them unindexed.
export const metadata: Metadata = {
  title: 'Employer',
  robots: { index: false, follow: false },
};

/**
 * Employer area auth rule: the profile role must be able to publish jobs.
 * `admin` passes through the capability matrix; job seekers are redirected to
 * their own dashboard instead of seeing hiring tools.
 */
export default async function EmployerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getServerAuth();

  if (!auth) redirect('/login?next=/employer');

  const allowed =
    auth.capabilities.has('jobs:write') ||
    auth.capabilities.has('applications:review') ||
    auth.isAdmin;

  if (!allowed) redirect('/dashboard');

  const roles: UserRole[] = auth.isAdmin
    ? ['jobSeeker', 'employer', 'recruiter', 'hiringManager', 'admin']
    : [auth.role];

  return (
    <EmployerShell
      user={{
        name: auth.user.name,
        email: auth.user.email,
        label: auth.role === 'admin' ? 'Administrator' : 'Employer account',
      }}
      role={auth.role}
      roles={roles}
    >
      {children}
    </EmployerShell>
  );
}
