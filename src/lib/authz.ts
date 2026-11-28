/**
 * Authentication + authorisation rules for Chapel Hill.
 *
 * Single source of truth for "who may do what". Every server route and every
 * protected layout goes through this module; nothing trusts a role, id or
 * ownership claim sent by the browser.
 *
 * Identity comes from Neon Auth (JWT verified against the branch JWKS). The
 * profile, role and admin grants come from the Neon Postgres tables `users`
 * and `admin_roles` — never from the client.
 */
import { getNeonAuthIdentityFromRequest, type NeonAuthIdentity } from './neon-auth';
import { getOrCreateUser } from '@/db/users';
import type { UserRole } from './types';
import type { users } from '@/db/schema';

export type UserRow = typeof users.$inferSelect;

export type Capability =
  | 'jobs:read'
  | 'jobs:create'
  | 'jobs:write'
  | 'applications:apply'
  | 'applications:read:own'
  | 'applications:read:company'
  | 'applications:review'
  | 'companies:read'
  | 'companies:write'
  | 'saved-jobs:manage'
  | 'storage:write'
  | 'users:read:any'
  | 'users:manage'
  | 'platform:admin';

/**
 * Role → capability matrix. `platform:admin` is deliberately reserved for the
 * admin role; self-service roles can never reach it (see `syncUser`, which
 * ignores client-supplied `role: 'admin'`).
 */
export const ROLE_CAPABILITIES: Record<UserRole, Capability[]> = {
  jobSeeker: [
    'jobs:read',
    'companies:read',
    'applications:apply',
    'applications:read:own',
    'saved-jobs:manage',
    'storage:write',
  ],
  employer: [
    'jobs:read',
    'jobs:write',
    'companies:read',
    'companies:write',
    'applications:read:company',
    'applications:review',
    'saved-jobs:manage',
    'storage:write',
  ],
  recruiter: [
    'jobs:read',
    'companies:read',
    'applications:read:company',
    'applications:review',
    'storage:write',
  ],
  hiringManager: [
    'jobs:read',
    'jobs:write',
    'companies:read',
    'companies:write',
    'applications:read:company',
    'applications:review',
    'storage:write',
  ],
  admin: [
    'jobs:read',
    // Publishing new listings is reserved for administrators; every other role
    // may only read jobs and manage applications.
    'jobs:create',
    'jobs:write',
    'companies:read',
    'companies:write',
    'applications:apply',
    'applications:read:own',
    'applications:read:company',
    'applications:review',
    'saved-jobs:manage',
    'storage:write',
    'users:read:any',
    'users:manage',
    'platform:admin',
  ],
};

/** HTTP-shaped error so routes can map failures without leaking internals. */
export class AuthError extends Error {
  readonly status: number;

  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

export type AuthContext = {
  identity: NeonAuthIdentity;
  user: UserRow;
  role: UserRole;
  isAdmin: boolean;
  capabilities: Set<Capability>;
};

function capabilitiesFor(role: UserRole, isAdmin: boolean): Set<Capability> {
  const caps = new Set<Capability>(ROLE_CAPABILITIES[role] ?? []);
  if (isAdmin) {
    for (const cap of ROLE_CAPABILITIES.admin) caps.add(cap);
  }
  return caps;
}

export async function authContextFromIdentity(
  identity: NeonAuthIdentity,
): Promise<AuthContext> {
  const { user, isAdmin } = await getOrCreateUser(identity);
  const role = user.role as UserRole;
  return {
    identity,
    user,
    role,
    isAdmin,
    capabilities: capabilitiesFor(role, isAdmin),
  };
}

/**
 * Resolves the caller from a Bearer Neon Auth JWT.
 * Returns `null` when the request is anonymous or the token is invalid.
 */
export async function getAuthContext(
  request: Request,
): Promise<AuthContext | null> {
  const identity = await getNeonAuthIdentityFromRequest(request);
  if (!identity) return null;
  return authContextFromIdentity(identity);
}

/** Throws `AuthError(401)` when the request is not authenticated. */
export async function requireAuth(request: Request): Promise<AuthContext> {
  const context = await getAuthContext(request);
  if (!context) throw new AuthError(401, 'Unauthorized');
  return context;
}

/** Throws `AuthError(403)` when the caller lacks a capability. */
export async function requireCapability(
  request: Request,
  capability: Capability,
): Promise<AuthContext> {
  const context = await requireAuth(request);
  if (!context.capabilities.has(capability)) {
    throw new AuthError(403, 'Forbidden');
  }
  return context;
}

/** Admin-only entry point used by the `/admin` surface and admin APIs. */
export async function requireAdmin(request: Request): Promise<AuthContext> {
  const context = await requireCapability(request, 'platform:admin');
  if (!context.isAdmin) throw new AuthError(403, 'Forbidden');
  return context;
}

export function hasCapability(
  context: AuthContext | null,
  capability: Capability,
): boolean {
  return Boolean(context?.capabilities.has(capability));
}

/**
 * Ownership checks. These are the rules that stop an authenticated user from
 * reading or mutating another account's rows.
 */
export function canManageApplication(
  context: AuthContext,
  application: { applicantId: string; companyId: string },
  companyEmployerId?: string | null,
): boolean {
  if (context.isAdmin) return true;
  if (context.capabilities.has('applications:read:own')) {
    return application.applicantId === context.user.id;
  }
  if (context.capabilities.has('applications:review')) {
    return (
      application.companyId === context.user.companyId ||
      companyEmployerId === context.user.id
    );
  }
  return false;
}

/** Object keys are scoped per user: `u/<userId>/<file>`. */
export function storagePrefixFor(context: AuthContext): string {
  return `u/${context.user.id}/`;
}

export function ownsStorageKey(context: AuthContext, key: string): boolean {
  return key.startsWith(storagePrefixFor(context));
}

/** Maps an `AuthError` (or anything else) to a JSON response payload. */
export function authErrorResponse(error: unknown): {
  status: number;
  body: { error: string };
} {
  if (error instanceof AuthError) {
    return { status: error.status, body: { error: error.message } };
  }
  return { status: 500, body: { error: 'Unexpected server error' } };
}
