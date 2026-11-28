import type { UserRole } from '@/lib/types';

// Publishing a listing is an administrator action only.
const POSTING_ROLES: UserRole[] = ['admin'];
const EMPLOYER_ROLES: UserRole[] = ['employer', 'recruiter', 'hiringManager'];

/** Roles allowed to create job listings (administrators only). */
export function canPostJobs(role: UserRole | null | undefined): boolean {
  return Boolean(role && POSTING_ROLES.includes(role));
}

/** Roles that represent the hiring side (used to stop them applying to jobs). */
export function isEmployerRole(role: UserRole | null | undefined): boolean {
  return Boolean(role && EMPLOYER_ROLES.includes(role));
}

/** The default landing area for a signed-in user, by role. */
export function homePathForRole(role: UserRole | null | undefined): string {
  if (role === 'admin') return '/admin';
  if (role && EMPLOYER_ROLES.includes(role)) return '/employer';
  return '/dashboard';
}
