/**
 * Shared helpers for the Neon services injected by `neon env pull`.
 *
 * These functions read the branch-scoped values that `neon deploy` writes into
 * `.env` / `.env.local`. Keeping the reads in one place makes it obvious which
 * service depends on which variable, and gives clear failures when a variable
 * has not been pulled yet.
 */
import { functionBaseUrl } from '@neon/env';

export function hasEnv(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Run \`neon env pull\` ` +
        'or `neon deploy` to inject the branch variables.',
    );
  }
  return value;
}

/** Database name embedded in Realtime capabilities, derived from DATABASE_URL. */
export function neonDatabaseName(): string {
  const url = requireEnv('DATABASE_URL');
  try {
    const name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
    return name || 'neondb';
  } catch {
    return 'neondb';
  }
}

/** Public HTTPS URL of a Neon Function on the currently linked branch. */
export function neonFunctionUrl(slug: string): string {
  return functionBaseUrl(slug);
}

/** Bucket declared in neon.ts. Defaults to the scaffolded `uploads` bucket. */
export function neonStorageBucket(): string {
  return process.env.NEON_BUCKET_NAME?.trim() || 'uploads';
}
