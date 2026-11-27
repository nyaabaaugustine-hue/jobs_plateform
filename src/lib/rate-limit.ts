/**
 * Rate limiting backed by Upstash Redis (REST).
 *
 * Adds the abuse protection the platform was missing: a fixed-window counter
 * per key, evaluated atomically with a Lua script so concurrent requests cannot
 * slip past the limit.
 *
 * Resilience: when Redis is not configured (local dev / first boot) or the
 * Redis call fails, the limiter **fails open** and logs — an outage of the
 * limiter must not take the whole app down. Configure it in production by
 * setting `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
 */
import { NextResponse } from 'next/server';
import { getRedis } from '@/lib/redis';

let warned = false;

/**
 * Atomic fixed-window counter:
 *   INCR the key; set the TTL on first hit; return {count, ttlMs}.
 */
const FIXED_WINDOW_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
return {current, ttl}
`;

export type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  /** Epoch milliseconds at which the current window resets. */
  reset: number;
  /** Whole seconds until reset — suitable for the `Retry-After` header. */
  retryAfter: number;
};

export type RateLimitOptions = {
  /** Logical identifier; namespaced internally (e.g. `jobs:list:<ip>`). */
  key: string;
  /** Max requests allowed inside the window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
};

export async function rateLimit({
  key,
  limit,
  windowMs,
}: RateLimitOptions): Promise<RateLimitResult> {
  const redis = getRedis();

  if (!redis) {
    if (!warned) {
      warned = true;
      console.warn(
        '[rate-limit] Upstash Redis is not configured; rate limiting is disabled. ' +
          'Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to enable it.',
      );
    }
    return {
      success: true,
      limit,
      remaining: limit,
      reset: Date.now() + windowMs,
      retryAfter: 0,
    };
  }

  try {
    const [count, ttl] = (await redis.eval(
      FIXED_WINDOW_SCRIPT,
      [`rl:${key}`],
      [windowMs],
    )) as [number, number];

    const ttlMs = ttl > 0 ? ttl : windowMs;
    const remaining = Math.max(0, limit - count);

    return {
      success: count <= limit,
      limit,
      remaining,
      reset: Date.now() + ttlMs,
      retryAfter: Math.ceil(ttlMs / 1000),
    };
  } catch (error) {
    console.error('[rate-limit] Redis error, failing open:', error);
    return {
      success: true,
      limit,
      remaining: limit,
      reset: Date.now() + windowMs,
      retryAfter: 0,
    };
  }
}

/** Best-effort client IP from the standard proxy headers. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/** Standard `429` payload with `Retry-After` and rate-limit headers. */
export function tooManyRequests(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: 'Too many requests. Please slow down and try again shortly.' },
    {
      status: 429,
      headers: {
        'Retry-After': String(result.retryAfter),
        'X-RateLimit-Limit': String(result.limit),
        'X-RateLimit-Remaining': String(result.remaining),
        'X-RateLimit-Reset': String(result.reset),
      },
    },
  );
}
