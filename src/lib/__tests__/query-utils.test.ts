import { describe, expect, it } from 'vitest';
import {
  canTransitionApplicationStatus,
  escapeLike,
  isJobExpired,
  isPgUniqueViolation,
} from '../query-utils';

describe('escapeLike', () => {
  it('escapes ILIKE wildcards and the escape character', () => {
    expect(escapeLike('50%_off\\deal')).toBe('50\\%\\_off\\\\deal');
    expect(escapeLike('accra')).toBe('accra');
    expect(escapeLike('')).toBe('');
  });
});

describe('isJobExpired', () => {
  it('treats missing expiry as never expired', () => {
    expect(isJobExpired(null)).toBe(false);
    expect(isJobExpired(undefined)).toBe(false);
  });

  it('treats past dates as expired (string or Date)', () => {
    expect(isJobExpired('2000-01-01T00:00:00Z')).toBe(true);
    expect(isJobExpired(new Date(Date.now() - 1_000))).toBe(true);
  });

  it('treats future dates as active', () => {
    expect(isJobExpired(new Date(Date.now() + 60_000))).toBe(false);
  });
});

describe('isPgUniqueViolation', () => {
  it('detects a direct 23505 error code', () => {
    const error = Object.assign(new Error('duplicate key'), { code: '23505' });
    expect(isPgUniqueViolation(error)).toBe(true);
  });

  it('detects a code wrapped in `cause` (postgres.js envelope)', () => {
    const inner = Object.assign(new Error('duplicate key'), { code: '23505' });
    const wrapped = new Error('query failed', { cause: inner });
    expect(isPgUniqueViolation(wrapped)).toBe(true);
  });

  it('rejects other errors', () => {
    expect(isPgUniqueViolation(new Error('something else'))).toBe(false);
    expect(isPgUniqueViolation(null)).toBe(false);
    expect(isPgUniqueViolation('23505')).toBe(false);
  });
});

describe('canTransitionApplicationStatus', () => {
  it('allows no-op transitions', () => {
    expect(canTransitionApplicationStatus('HIRED', 'HIRED', false)).toBe(true);
  });

  it('lets admins reopen terminal states', () => {
    expect(canTransitionApplicationStatus('HIRED', 'INTERVIEW', true)).toBe(true);
    expect(canTransitionApplicationStatus('REJECTED', 'SHORTLISTED', true)).toBe(true);
  });

  it('blocks non-admins from reopening terminal states', () => {
    expect(canTransitionApplicationStatus('HIRED', 'INTERVIEW', false)).toBe(false);
    expect(canTransitionApplicationStatus('REJECTED', 'APPLIED', false)).toBe(false);
  });

  it('allows non-admins to move non-terminal states forward', () => {
    expect(canTransitionApplicationStatus('APPLIED', 'UNDER_REVIEW', false)).toBe(true);
  });
});
