import { redirect } from 'next/navigation';
import { getServerAuth } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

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
