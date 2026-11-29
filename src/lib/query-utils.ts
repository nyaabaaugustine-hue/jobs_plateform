import { isNull, gt, or, type AnyColumn } from 'drizzle-orm';

export const ALLOWED_JOB_TYPES = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Volunteer',
] as const;

export const ALLOWED_EXPERIENCE_LEVELS = [
  'Entry',
  'Mid-level',
  'Senior',
] as const;

export const ALLOWED_APPLICATION_STATUSES = [
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFER',
  'HIRED',
  'REJECTED',
] as const;

export type JobTypeValue = (typeof ALLOWED_JOB_TYPES)[number];
export type ExperienceLevelValue = (typeof ALLOWED_EXPERIENCE_LEVELS)[number];
export type ApplicationStatusValue = (typeof ALLOWED_APPLICATION_STATUSES)[number];

/** Escapes SQL LIKE/ILIKE wildcards (`\`, `%`, `_`) in user search text. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/** Drizzle predicate matching jobs that have no expiry or expire in the future. */
export function notExpired(expiresAtCol: AnyColumn, now = new Date()) {
  return or(isNull(expiresAtCol), gt(expiresAtCol, now))!;
}

export function isJobExpired(expiresAt: Date | string | null | undefined, now = new Date()): boolean {
  if (!expiresAt) return false;
  const date = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  return Number.isFinite(date.getTime()) && date.getTime() <= now.getTime();
}

/** Validates Postgres unique-constraint error code `23505` (direct or wrapped in `cause`). */
export function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; cause?: unknown };
  if (record.code === '23505') return true;
  if (record.cause && typeof record.cause === 'object') {
    return (record.cause as { code?: unknown }).code === '23505';
  }
  return false;
}

const TERMINAL_APPLICATION_STATUSES = new Set<ApplicationStatusValue>(['HIRED', 'REJECTED']);

/**
 * Validates ATS status transitions. Non-admins cannot reopen terminal
 * (`HIRED` / `REJECTED`) applications into another stage.
 */
export function canTransitionApplicationStatus(
  from: ApplicationStatusValue,
  to: ApplicationStatusValue,
  isAdmin: boolean,
): boolean {
  if (from === to) return true;
  if (isAdmin) return true;
  return !TERMINAL_APPLICATION_STATUSES.has(from);
}
