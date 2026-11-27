import { Redis } from '@upstash/redis';

let client: Redis | null = null;

/**
 * Shared Upstash Redis client, or `null` when the REST credentials are not
 * configured. Callers must handle the `null` case explicitly (the rate limiter
 * fails open, for example) so a missing/misconfigured Redis never crashes the
 * app or blocks traffic in local development.
 *
 * Server-only: `UPSTASH_REDIS_REST_TOKEN` must never reach the browser.
 */
export function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  if (!client) client = new Redis({ url, token });
  return client;
}
