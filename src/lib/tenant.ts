import { eq } from 'drizzle-orm';

import { companies, db } from '@/db';
import type { AuthContext } from '@/lib/authz';

/**
 * Resolves the company ids a hiring-side caller may read.
 *
 * - `null` means "all companies" (platform admin).
 * - An empty array means the caller is not attached to any company.
 *
 * Membership is derived from the server-side user row: `users.company_id` for
 * teammates, or `companies.employer_id` for the company owner. A client can
 * never widen this scope.
 */
export async function resolveCompanyScope(
  context: AuthContext,
): Promise<string[] | null> {
  if (context.isAdmin) return null;

  const ids = new Set<string>();
  if (context.user.companyId) ids.add(context.user.companyId);

  const owned = await db
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.employerId, context.user.id));
  for (const row of owned) ids.add(row.id);

  return [...ids];
}
