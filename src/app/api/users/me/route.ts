import { NextResponse } from 'next/server';
import { getOrCreateUser } from '@/db/users';
import { getNeonAuthIdentityFromRequest, type NeonAuthIdentity } from '@/lib/neon-auth';
import { getAuthContext } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Returns the Postgres profile for the caller's verified Neon Auth token,
 * creating the row on first login. Reads from the Postgres `users` and
 * `admin_roles` tables.
 *
 * Returns 401 when the token cannot be verified; 500 when the profile
 * cannot be loaded from the database.
 */
export async function GET(request: Request) {
  const identity = await getNeonAuthIdentityFromRequest(request);
  if (!identity) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Extra safety: verify the identity can produce an auth context.
  // This also catches cases where getOrCreateUser would throw due to
  // a missing DB connection or schema mismatch.
  try {
    const ctx = await getAuthContext(request);
    if (!ctx) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ user: ctx.user, role: ctx.role, isAdmin: ctx.isAdmin });
  } catch (error) {
    console.error('[api/users/me] unexpected error:', error);
    return NextResponse.json(
      { error: 'Could not load the user profile.' },
      { status: 500 },
    );
  }
}
