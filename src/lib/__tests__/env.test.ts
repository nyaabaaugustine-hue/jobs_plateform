import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

import { validateEnv } from '../env';

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.unstubAllEnvs();
});

describe('validateEnv', () => {
  it('is fatal in development without DATABASE_URL (no embedded fallback)', () => {
    vi.stubEnv('NODE_ENV', 'development');
    delete process.env.DATABASE_URL;

    expect(() => validateEnv()).toThrow(/DATABASE_URL/);
  });

  it('is fatal in production without DATABASE_URL', () => {
    vi.stubEnv('NODE_ENV', 'production');
    delete process.env.DATABASE_URL;

    expect(() => validateEnv()).toThrow(/DATABASE_URL/);
  });

  it('passes when DATABASE_URL is set', () => {
    vi.stubEnv('NODE_ENV', 'development');
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/chapelhill';

    const result = validateEnv();
    expect(result.fatal).toEqual([]);
  });

  it('lists degraded feature variables without throwing', () => {
    vi.stubEnv('NODE_ENV', 'development');
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/chapelhill';
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.RESEND_API_KEY;
    process.env.SLACK_WEBHOOK_URL = 'https://hooks.slack.test/T/B/x';

    const result = validateEnv();
    expect(result.fatal).toEqual([]);
    expect(result.degraded).toContain('UPSTASH_REDIS_REST_URL');
    expect(result.degraded).toContain('RESEND_API_KEY');
    expect(result.degraded).not.toContain('SLACK_WEBHOOK_URL');
  });
});
