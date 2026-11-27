import { NextResponse } from 'next/server';
import { getOrCreateUser } from '@/db/users';
import { getNeonAuthIdentityFromRequest } from '@/lib/neon-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Returns the Postgres profile for the caller's verified Neon Auth token,
 * creating the row on first login. Reads from the Postgres `users` and
 * `admin_roles` tables.
 */
export async function GET(request: Request) {
  const identity = await getNeonAuthIdentityFromRequest(request);
  if (!identity) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { user, isAdmin } = await getOrCreateUser(identity);
    return NextResponse.json({ user, role: user.role, isAdmin });
  } catch (error) {
    console.error('[api/users/me] failed:', error);
    return NextResponse.json(
      { error: 'Could not load the user profile.' },
      { status: 500 },
    );
  }
}
