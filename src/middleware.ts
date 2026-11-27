import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from './lib/session-cookie';

/**
 * First line of the auth rules: private areas require a Neon Auth session.
 *
 * Middleware runs on the edge, where the Postgres profile is not reachable, so
 * it only proves that a session cookie exists and sends anonymous visitors to
 * sign in. The authoritative checks (verified JWT -> Neon Postgres role) run in
 * the protected layouts and in every API route.
 *
 * Fail-closed: a request with no recognisable session cookie never reaches
 * `/admin`, `/employer` or `/dashboard`.
 */
const PROTECTED_PREFIXES = ['/admin', '/employer', '/dashboard', '/hilladmin'];

function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      (cookie) =>
        cookie.name.includes('session_token') ||
        cookie.name.includes('better-auth.session') ||
        cookie.name.includes('neon-auth.session') ||
        cookie.name === SESSION_COOKIE,
    );
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!isProtected) return NextResponse.next();
  if (hasSessionCookie(request)) return NextResponse.next();

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/admin/:path*', '/employer/:path*', '/dashboard/:path*', '/hilladmin'],
};
