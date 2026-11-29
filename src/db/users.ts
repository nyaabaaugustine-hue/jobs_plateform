/**
 * Identity <-> Postgres bridge.
 *
 * Neon Auth owns credentials and sessions; this module maps a verified Neon
 * Auth identity onto the `users` table and keeps the role in sync. Profiles and
 * roles are persisted in the `users` and `admin_roles` tables.
 */
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { NeonAuthIdentity } from '@/lib/neon-auth';
import type { UserRole } from '@/lib/types';
import { db, ensureDb } from './index';
import { adminRoles, users } from './schema';

/** Roles a user may assign to themselves. Privileged org/admin roles are excluded. */
const SELF_SERVICE_ROLES: UserRole[] = [
  'jobSeeker',
  'employer',
];

type UserRow = typeof users.$inferSelect;
type ProfileData = NonNullable<typeof users.$inferInsert.profileData>;

export type SyncedUser = {
  user: UserRow;
  isAdmin: boolean;
};

export type SyncUserInput = {
  role?: unknown;
  name?: unknown;
  firstName?: unknown;
  lastName?: unknown;
  avatar?: unknown;
  professionalTitle?: unknown;
  profileData?: unknown;
};

function asText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function asSelfServiceRole(value: unknown): UserRole | undefined {
  return typeof value === 'string' &&
    (SELF_SERVICE_ROLES as string[]).includes(value)
    ? (value as UserRole)
    : undefined;
}

function asProfileData(value: unknown): ProfileData | undefined {
  return value !== null && typeof value === 'object'
    ? (value as ProfileData)
    : undefined;
}

async function findByAuthId(authId: string): Promise<UserRow | undefined> {
  const [row] = await db
    .select()
    .from(users)
    .where(eq(users.authId, authId))
    .limit(1);
  return row;
}

async function findByEmail(email: string): Promise<UserRow | undefined> {
  const [row] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
    .limit(1);
  return row;
}

async function toResult(user: UserRow): Promise<SyncedUser> {
  const [admin] = await db
    .select()
    .from(adminRoles)
    .where(eq(adminRoles.userId, user.id))
    .limit(1);

  return { user, isAdmin: Boolean(admin) || user.role === 'admin' };
}

/**
 * Finds the Postgres row for a verified Neon Auth identity, claiming a seeded
 * row with the same email when possible, and creating one otherwise.
 */
export async function getOrCreateUser(
  identity: NeonAuthIdentity,
): Promise<SyncedUser> {
  await ensureDb();

  let user = await findByAuthId(identity.uid);

  // Seeded demo accounts (employer@example.com, ...) have no Neon Auth user id yet.
  // In production, never auto-claim an admin account by email to prevent account takeover.
  if (!user && identity.email) {
    const existing = await findByEmail(identity.email);
    const canClaimByEmail =
      existing &&
      existing.authId === null &&
      (existing.role !== 'admin' || process.env.NODE_ENV !== 'production');

    if (canClaimByEmail) {
      const [claimed] = await db
        .update(users)
        .set({ authId: identity.uid, updatedAt: new Date() })
        .where(and(eq(users.id, existing.id), isNull(users.authId)))
        .returning();
      if (claimed) {
        user = claimed;
      }
    }
  }

  if (!user) {
    const email = identity.email ?? `${identity.uid}@users.noreply.local`;
    try {
      [user] = await db
        .insert(users)
        .values({
          authId: identity.uid,
          email,
          name: identity.name ?? identity.email?.split('@')[0] ?? 'New user',
          avatar: identity.picture ?? null,
          role: 'jobSeeker',
        })
        .returning();
    } catch (error) {
      // Another request may have inserted the same email concurrently.
      const existing = identity.email
        ? await findByEmail(identity.email)
        : undefined;
      if (!existing) throw error;
      user = existing;
    }
  }

  return toResult(user);
}

/**
 * Applies profile fields supplied by the client. Role changes are restricted
 * to self-service roles, so a client can never grant itself `admin`.
 */
export async function syncUser(
  identity: NeonAuthIdentity,
  input: SyncUserInput,
): Promise<SyncedUser> {
  const { user } = await getOrCreateUser(identity);

  const updates: Partial<typeof users.$inferInsert> = {};
  const name = asText(input.name);
  const firstName = asText(input.firstName);
  const lastName = typeof input.lastName === 'string' ? input.lastName.trim() : undefined;
  const avatar = asText(input.avatar);
  const professionalTitle =
    typeof input.professionalTitle === 'string' ? input.professionalTitle.trim() : undefined;
  const profileData = asProfileData(input.profileData);
  const role = asSelfServiceRole(input.role);

  if (name) updates.name = name;
  if (firstName) updates.firstName = firstName;
  if (lastName !== undefined) updates.lastName = lastName || null;
  if (avatar) updates.avatar = avatar;
  if (professionalTitle !== undefined) updates.professionalTitle = professionalTitle || null;
  if (profileData) updates.profileData = profileData;
  // Never let a user demote themselves through the profile form.
  if (role && user.role !== 'admin') updates.role = role;

  if (Object.keys(updates).length === 0) {
    return toResult(user);
  }

  const [updated] = await db
    .update(users)
    .set({ ...updates, updatedAt: new Date() })
    .where(eq(users.id, user.id))
    .returning();

  return toResult(updated);
}
