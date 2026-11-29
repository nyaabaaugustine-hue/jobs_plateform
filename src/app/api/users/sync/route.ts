import { NextResponse } from 'next/server';
import { syncUser, type SyncUserInput } from '@/db/users';
import { getNeonAuthIdentityFromRequest } from '@/lib/neon-auth';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Creates or updates the caller's Postgres profile after registration.
 * Neon Auth bearer token -> Postgres `users` row upsert.
 */
export async function POST(request: Request) {
  // IP-keyed so unauthenticated spam is rejected before any JWT work.
  const limitResult = await rateLimit({
    key: `auth:sync:${clientIp(request)}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  const identity = await getNeonAuthIdentityFromRequest(request);
  if (!identity) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: SyncUserInput = {};
  try {
    body = (await request.json()) as SyncUserInput;
  } catch {
    // An empty body is valid: it just claims/creates the row.
  }

  try {
    const { user, isAdmin } = await syncUser(identity, body);
    return NextResponse.json({ user, role: user.role, isAdmin });
  } catch (error) {
    console.error('[api/users/sync] failed:', error);
    return NextResponse.json(
      { error: 'Could not save the user profile.' },
      { status: 500 },
    );
  }
}
