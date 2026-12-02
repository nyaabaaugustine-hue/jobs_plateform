/**
 * Boot-time environment validation (FAULT_TOLERANCE_PLAN.md §6.4).
 *
 * The first use of a missing variable used to surface as an opaque 500 deep
 * in a request. This module moves the check to process start:
 *
 *  - **Fatal** (throws in production): `DATABASE_URL` — without it every
 *    request fails anyway (src/db/index.ts throws), so failing at boot is
 *    strictly clearer. Development keeps the PGlite fallback.
 *  - **Warning** (logged once, reported to Sentry): the variables behind
 *    specific features. The app serves pages without them; each feature
 *    degrades per-use (rate limiter fails open, storage fails closed, …).
 *
 * Called from `src/instrumentation.ts` `register()`.
 */
import * as Sentry from '@sentry/nextjs';

const FEATURE_VARS: { name: string; feature: string }[] = [
  { name: 'NEON_AUTH_BASE_URL', feature: 'server-side auth verification' },
  { name: 'NEON_AUTH_JWKS_URL', feature: 'server-side auth verification' },
  { name: 'AWS_ACCESS_KEY_ID', feature: 'object storage (uploads)' },
  { name: 'AWS_SECRET_ACCESS_KEY', feature: 'object storage (uploads)' },
  { name: 'AWS_ENDPOINT_URL_S3', feature: 'object storage (uploads)' },
  { name: 'AWS_REGION', feature: 'object storage (uploads)' },
  { name: 'NEON_REALTIME_URL', feature: 'realtime features' },
  { name: 'NEON_REALTIME_SECRET', feature: 'realtime features' },
  { name: 'UPSTASH_REDIS_REST_URL', feature: 'rate limiting & caching' },
  { name: 'UPSTASH_REDIS_REST_TOKEN', feature: 'rate limiting & caching' },
  { name: 'RESEND_API_KEY', feature: 'email notifications' },
  { name: 'SLACK_WEBHOOK_URL', feature: 'Slack alerts' },
];

export type EnvValidationResult = {
  /** Missing variable names that are fatal in this environment. */
  fatal: string[];
  /** Missing variable names that only degrade features. */
  degraded: string[];
};

export function validateEnv(): EnvValidationResult {
  const isProd = process.env.NODE_ENV === 'production';
  // During `next build`, page-data collection runs with NODE_ENV=production
  // but no runtime secrets in CI; the fail-fast contract applies at RUNTIME.
  // Next sets NEXT_PHASE=phase-production-build for the build itself.
  const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

  const fatal: string[] = [];
  if (!process.env.DATABASE_URL?.trim() && isProd && !isBuildPhase) {
    fatal.push('DATABASE_URL');
  }

  const degraded = FEATURE_VARS.filter(({ name }) => !process.env[name]?.trim()).map(
    ({ name }) => name,
  );

  if (fatal.length > 0) {
    const message =
      `Missing required environment variables: ${fatal.join(', ')}. ` +
      'Set them in the host secret store (Vercel project settings / render env) ' +
      'and redeploy. Point DATABASE_URL at your PostgreSQL server ' +
      '(Neon pooled URL for serverless).';
    console.error('[env] ' + message);
    Sentry.captureException(new Error(message));
    throw new Error(message);
  }

  if (degraded.length > 0) {
    const detail = degraded
      .map((name) => {
        const feature = FEATURE_VARS.find((v) => v.name === name)?.feature ?? 'related feature';
        return `${name} (${feature})`;
      })
      .join(', ');
    console.warn(
      `[env] Optional variables not set — related features will degrade: ${detail}.`,
    );
  }

  return { fatal, degraded };
}
