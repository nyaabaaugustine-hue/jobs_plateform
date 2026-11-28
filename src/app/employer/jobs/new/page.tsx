import { redirect } from 'next/navigation';
import { getServerAuth } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

/**
 * Legacy employer post-job URL. Publishing listings is administrator-only, so
 * this route sends admins to the admin form and everyone else back to their
 * employer workspace instead of rendering a form that would be rejected.
 */
export default async function NewEmployerJobPage() {
  const auth = await getServerAuth();

  if (!auth) redirect('/login?next=%2Fadmin%2Fjobs%2Fnew');
  if (auth.isAdmin) redirect('/admin/jobs/new');

  redirect('/employer');
}
