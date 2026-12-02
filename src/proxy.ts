import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from './lib/session-cookie';
import { buildCspHeader } from './lib/csp';
import { clientIp, rateLimit, tooManyRequests } from './lib/rate-limit';

/**
 * First line of both the auth rules and the security headers:
 *
 *  - **CSP**: every HTML response gets a fresh nonce that
 *    `src/app/layout.tsx` reads back via `x-nonce` and stamps on `<html>`,
 *    so Next.js tags its own scripts with it (see `src/lib/csp.ts`).
 *  - **Auth**: private areas require a Neon Auth session cookie. Middleware
 *    runs on the edge, where the Postgres profile is not reachable, so it only
 *    proves that a session cookie exists and sends anonymous visitors to sign
 *    in. The authoritative checks (verified JWT -> Neon Postgres role) run in
 *    the protected layouts and in every API route. Fail-closed: a request with
 *    no recognisable session cookie never reaches `/admin`, `/employer` or
 *    `/dashboard`.
 *  - **Abuse**: `/login` and `/register` page loads are rate limited per IP
 *    (Upstash Redis; fails open when Redis is unset so an outage never locks
 *    visitors out of signing in).
 */
const PROTECTED_PREFIXES = ['/admin', '/employer', '/dashboard'];
const AUTH_PAGE_PREFIXES = ['/login', '/register'];

/** Per-IP page-view budget for the auth pages — generous for humans,
 *  restrictive for scripted credential flows. */
const AUTH_PAGE_LIMIT = { limit: 60, windowMs: 60_000 };

function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      (cookie: { name: string }) =>
        cookie.name.includes('session_token') ||
        cookie.name.includes('better-auth.session') ||
        cookie.name.includes('neon-auth.session') ||
        cookie.name === SESSION_COOKIE,
    );
}

/** Fresh nonce for this request; base64 so it is header-safe. */
function newNonce(): string {
  return btoa(crypto.randomUUID());
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const nonce = newNonce();

  // Correlation ID for logs and error reports (FAULT_TOLERANCE_PLAN.md §7.1):
  // generated per request, forwarded to server code, echoed on the response.
  const requestId =
    request.headers.get('x-request-id') ?? `req_${crypto.randomUUID()}`;

  // Hand the nonce to the server components that render <html nonce={...}>.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('x-request-id', requestId);

  const responseHeaders = new Headers();
  responseHeaders.set('Content-Security-Policy', buildCspHeader(nonce));
  responseHeaders.set('x-request-id', requestId);

  const withSecurityHeaders = (response: NextResponse) => {
    responseHeaders.forEach((value, key) => response.headers.set(key, value));
    return response;
  };

  // Rate-limit the sign-in / sign-up pages (per IP, fail open).
  if (AUTH_PAGE_PREFIXES.some((prefix) => pathname === prefix)) {
    const limitResult = await rateLimit({
      key: `auth:page:${pathname}:${clientIp(request)}`,
      limit: AUTH_PAGE_LIMIT.limit,
      windowMs: AUTH_PAGE_LIMIT.windowMs,
    });
    if (!limitResult.success) return withSecurityHeaders(tooManyRequests(limitResult));
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!isProtected || hasSessionCookie(request)) {
    return withSecurityHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
    );
  }

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return withSecurityHeaders(NextResponse.redirect(loginUrl));
}

export const config = {
  // Everything except immutable build assets; API responses inherit the header
  // too (harmless for JSON, and it keeps the rule in one place).
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

