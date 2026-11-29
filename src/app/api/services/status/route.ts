import { NextResponse } from 'next/server';
import { hasEnv, neonDatabaseName, neonStorageBucket } from '@/lib/neon-env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Reports which Neon services have usable branch credentials, without secrets. */
export async function GET() {
  const postgresConfigured = hasEnv('DATABASE_URL');
  const functionsConfigured =
    hasEnv('NEON_BRANCH_ID') && hasEnv('NEON_FUNCTION_HOST_SUFFIX');

  let helloUrl: string | null = null;
  if (functionsConfigured) {
    try {
      const { functionBaseUrl } = await import('@neon/env');
      helloUrl = functionBaseUrl('hello');
    } catch {
      helloUrl = null;
    }
  }

  return NextResponse.json({
    ok: true,
    services: {
      postgres: {
        configured: postgresConfigured,
        driver: postgresConfigured ? 'postgres' : 'pglite',
        database: postgresConfigured ? neonDatabaseName() : null,
      },
      auth: {
        // Public endpoints ship with built-in fallbacks, so auth is always usable.
        configured: true,
        baseUrlConfigured: hasEnv('NEON_AUTH_BASE_URL'),
        jwksConfigured: hasEnv('NEON_AUTH_JWKS_URL'),
        usingBuiltInFallback:
          !hasEnv('NEON_AUTH_BASE_URL') || !hasEnv('NEON_AUTH_JWKS_URL'),
      },
      objectStorage: {
        configured:
          hasEnv('AWS_ACCESS_KEY_ID') &&
          hasEnv('AWS_SECRET_ACCESS_KEY') &&
          hasEnv('AWS_ENDPOINT_URL_S3') &&
          hasEnv('AWS_REGION'),
        bucket: hasEnv('AWS_ENDPOINT_URL_S3') ? neonStorageBucket() : null,
      },
      functions: {
        configured: functionsConfigured,
        helloUrl,
      },
      realtime: {
        configured: hasEnv('NEON_REALTIME_URL') && hasEnv('NEON_REALTIME_SECRET'),
        database: postgresConfigured ? neonDatabaseName() : null,
      },
      // Upstash services (Redis backs the rate limiter; all fail open when unset).
      redis: {
        configured: hasEnv('UPSTASH_REDIS_REST_URL') && hasEnv('UPSTASH_REDIS_REST_TOKEN'),
        urlConfigured: hasEnv('UPSTASH_REDIS_REST_URL'),
      },
      vector: {
        configured: hasEnv('UPSTASH_VECTOR_REST_URL') && hasEnv('UPSTASH_VECTOR_REST_TOKEN'),
      },
      qstash: {
        configured: hasEnv('QSTASH_URL') && hasEnv('QSTASH_TOKEN'),
        signingKeysConfigured:
          hasEnv('QSTASH_CURRENT_SIGNING_KEY') && hasEnv('QSTASH_NEXT_SIGNING_KEY'),
      },
    },
  });
}
