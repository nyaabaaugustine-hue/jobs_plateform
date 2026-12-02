/**
 * Cache-aside with stale-on-error for public catalogue reads.
 *
 * (FAULT_TOLERANCE_PLAN.md §5.1–5.2) Postgres stays the source of truth; this
 * cache is an optimization AND a shock absorber:
 *
 *  - TTL caching trims Neon load (and cold-start compute wake-ups) for hot
 *    public reads such as the jobs feed and featured companies.
 *  - When the loader (i.e. Postgres) fails, the last-good value is served for
 *    up to `staleSec` instead of surfacing a 500 — degraded beats down.
 *
 * Layers: Upstash Redis (shared across instances, optional) → in-memory Map
 * (per instance, always available) → last-good memory snapshot → loader.
 * Redis is best-effort everywhere: any Redis error just falls through to the
 * next layer. Values must be JSON-serializable.
 */

import { getRedis } from './redis';
import { withTimeout } from './resilience';
import { increment } from './metrics';

/** Hard bound for every Redis round-trip here (same reasoning as rate-limit). */
const REDIS_TIMEOUT_MS = 300;

/** Per-instance memory cap; on overflow the oldest key is evicted. */
const MEMORY_MAX_KEYS = 500;

/** Default window for serving last-good data after a loader failure. */
export const DEFAULT_STALE_SEC = 300;

type CacheEntry<T> = { value: T; expiresAt: number; storedAt: number };

const memory = new Map<string, CacheEntry<unknown>>();

function rememberMemory<T>(key: string, value: T, ttlSec: number): void {
  if (memory.size >= MEMORY_MAX_KEYS && !memory.has(key)) {
    const oldest = memory.keys().next().value;
    if (oldest !== undefined) memory.delete(oldest);
  }
  memory.set(key, { value, expiresAt: Date.now() + ttlSec * 1_000, storedAt: Date.now() });
}

function readRedis<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (!redis) return Promise.resolve(null);
  return withTimeout(
    async () => {
      const raw = (await redis.get(key)) as T | null | undefined;
      return raw ?? null;
    },
    REDIS_TIMEOUT_MS,
    `cache-get:${key}`,
  ).catch(() => null);
}

function writeRedis(key: string, value: unknown, ttlSec: number): void {
  const redis = getRedis();
  if (!redis) return;
  void withTimeout(
    () => redis.set(key, value, { ex: ttlSec }) as Promise<unknown>,
    REDIS_TIMEOUT_MS,
    `cache-set:${key}`,
  ).catch(() => {
    /* best-effort */
  });
}

export type CacheResult<T> = {
  data: T;
  /** True when served from the last-good snapshot after a loader failure. */
  degraded: boolean;
};

/**
 * Cache-aside read-through.
 *
 * @param key      stable cache key, e.g. `jobs:feed:active`
 * @param ttlSec   fresh window in seconds
 * @param loader   the authoritative read (Postgres)
 * @param staleSec how long a last-good value may be served after failures
 */
export async function getOrSet<T>(
  key: string,
  ttlSec: number,
  loader: () => Promise<T>,
  options: { staleSec?: number } = {},
): Promise<CacheResult<T>> {
  const staleSec = options.staleSec ?? DEFAULT_STALE_SEC;

  // 1) Redis (shared) → 2) memory.
  const shared = await readRedis<T>(key);
  if (shared !== null) {
    rememberMemory(key, shared, ttlSec);
    return { data: shared, degraded: false };
  }
  const local = memory.get(key);
  if (local && local.expiresAt > Date.now()) {
    return { data: local.value as T, degraded: false };
  }

  // 3) Loader (Postgres). On failure, 4) last-good snapshot.
  try {
    const data = await loader();
    rememberMemory(key, data, ttlSec);
    writeRedis(key, data, ttlSec);
    return { data, degraded: false };
  } catch (error) {
    increment('cacheLoaderFailures');
    if (local && Date.now() - local.storedAt <= staleSec * 1_000) {
      console.error(`[cache] ${key}: loader failed, serving last-good data`, error);
      increment('cacheDegradedReads');
      return { data: local.value as T, degraded: true };
    }
    throw error;
  }
}

/**
 * Drops cache keys after a write (write-through invalidation). Callers own
 * their key vocabulary; pass the exact keys or a prefix to sweep.
 */
export function invalidateCache(keysOrPrefix: string | string[]): void {
  const entries = Array.isArray(keysOrPrefix) ? keysOrPrefix : [keysOrPrefix];
  for (const entry of entries) {
    const isPrefix = entry.endsWith('*');
    if (isPrefix) {
      const prefix = entry.slice(0, -1);
      for (const key of memory.keys()) {
        if (key.startsWith(prefix)) memory.delete(key);
      }
    } else {
      memory.delete(entry);
    }
  }

  const redis = getRedis();
  if (!redis) return;
  for (const entry of entries) {
    if (!entry.endsWith('*')) {
      void withTimeout(
        () => redis.del(entry) as Promise<unknown>,
        REDIS_TIMEOUT_MS,
        `cache-del:${entry}`,
      ).catch(() => {
        /* best-effort */
      });
    }
  }
}
