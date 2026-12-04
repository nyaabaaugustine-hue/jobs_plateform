import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/users', () => ({ getOrCreateUser: vi.fn() }));
vi.mock('@/lib/neon-auth', () => ({
  getNeonAuthIdentityFromRequest: vi.fn(),
}));
import {
  AuthError,
  ROLE_CAPABILITIES,
  authErrorResponse,
  canManageApplication,
  ownsStorageKey,
  storagePrefixFor,
  type AuthContext,
} from '@/lib/authz';
import { safeObjectKey } from '@/lib/neon-storage';

function context(overrides: Partial<AuthContext> = {}): AuthContext {
  return {
    identity: {} as AuthContext['identity'],
    user: { id: 'user-a', companyId: 'company-a' } as AuthContext['user'],
    role: 'jobSeeker',
    isAdmin: false,
    capabilities: new Set(ROLE_CAPABILITIES.jobSeeker),
    ...overrides,
  };
}

describe('authorization boundaries', () => {
  it('does not let a job seeker manage another user’s application', () => {
    const applicant = context();

    expect(
      canManageApplication(applicant, {
        applicantId: 'user-b',
        companyId: 'company-a',
      }),
    ).toBe(false);
    expect(
      canManageApplication(applicant, {
        applicantId: 'user-a',
        companyId: 'company-b',
      }),
    ).toBe(true);
  });

  it('limits application review to the caller’s company and admins', () => {
    const employer = context({
      role: 'employer',
      capabilities: new Set(ROLE_CAPABILITIES.employer),
    });
    const application = { applicantId: 'user-b', companyId: 'company-a' };

    expect(canManageApplication(employer, application)).toBe(true);
    expect(
      canManageApplication(employer, { ...application, companyId: 'company-b' }),
    ).toBe(false);
    expect(
      canManageApplication(
        context({ isAdmin: true }),
        { ...application, companyId: 'company-b' },
      ),
    ).toBe(true);
  });

  it('scopes object keys to an exact per-user prefix', () => {
    const owner = context();

    expect(storagePrefixFor(owner)).toBe('u/user-a/');
    expect(ownsStorageKey(owner, 'u/user-a/resume.pdf')).toBe(true);
    expect(ownsStorageKey(owner, 'u/user-ab/resume.pdf')).toBe(false);
    expect(ownsStorageKey(owner, 'u/user-b/resume.pdf')).toBe(false);
  });

  it('sanitizes storage key suffixes without accepting absolute paths', () => {
    expect(safeObjectKey('/résumé final.pdf')).toBe('r-sum--final.pdf');
    expect(safeObjectKey('')).toBe('file');
  });

  it('returns generic production errors for unexpected authorization failures', () => {
    expect(authErrorResponse(new Error('database password leaked'))).toEqual({
      status: 500,
      body: { error: 'Unexpected server error' },
    });
    expect(authErrorResponse(new AuthError(403, 'Forbidden'))).toEqual({
      status: 403,
      body: { error: 'Forbidden' },
    });
  });
});
