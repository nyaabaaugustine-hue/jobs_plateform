import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerAuth } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

// Admin-only console: keep it out of search results.
export const metadata: Metadata = {
  title: 'Admin console',
  robots: { index: false, follow: false },
};

/** `/hilladmin` is an admin-only surface: same rule as `/admin`. */
export default async function HillAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getServerAuth();

  if (!auth) redirect('/login?next=/hilladmin');
  if (!auth.isAdmin) redirect('/dashboard');

  return <>{children}</>;
}
