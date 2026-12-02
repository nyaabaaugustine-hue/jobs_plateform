'use client';

/**
 * Best-effort session resume for the public auth pages (login / register).
 *
 * When a visitor who already has a live Neon Auth session opens `/login` or
 * `/register` (bookmark, back button, or a middleware bounce after the
 * first-party `chapelhill_session` cookie expired), they should continue to
 * their dashboard instead of signing in again.
 *
 * Resume steps (mirrors the manual sign-in tail of `handleLogin`):
 *   1. Resolve the JWKS-verifiable JWT from the existing Neon session.
 *   2. POST /api/auth/session to (re)establish the first-party cookie —
 *      without it the middleware bounces the dashboard straight back here
 *      even though Neon Auth is signed in.
 *   3. Full-navigation to the resolved destination.
 *
 * Failure is silent by design: if the JWT cannot be resolved, the bridge
 * fails, or the watchdog below fires, the auth form simply stays usable and
 * the visitor signs in manually. Runs at most once per page mount.
 */

import { useEffect, useRef } from 'react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type ResumeOptions = {
  /**
   * True only when the auth provider finished loading, an authenticated user
   * is present, and no manual sign-in/up is in flight (the manual flow owns
   * its own navigation).
   */
  enabled: boolean;
  /** Returns the post-resume destination, or null to stay on the page. */
  getDestination: () => string | null;
  /** Optional UI hooks, e.g. the login page's "Restoring session…" state. */
  onStart?: () => void;
  onSettle?: () => void;
};

/** Never leave the page stuck on a hung resume — after this the form unlocks. */
const RESUME_TIMEOUT_MS = 6_000;

export function useResumeSession({
  enabled,
  getDestination,
  onStart,
  onSettle,
}: ResumeOptions): void {
  // `startedRef` makes the resume run once even though `getDestination` (and
  // other closures) are recreated on every render.
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current || !enabled) return;
    startedRef.current = true;

    let cancelled = false;
    onStart?.();

    void (async () => {
      try {
        const authClient = (await getAuthClient()) as {
          getSession: (...args: unknown[]) => Promise<unknown>;
        };
        const token = await resolveNeonJwt(authClient, null);
        if (!token || cancelled) return;

        const response = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
          cache: 'no-store',
        });
        if (!response.ok || cancelled) return;

        const destination = getDestination();
        if (!cancelled && destination) {
          // Full navigation (not client-side push) so middleware and server
          // layouts re-read the freshly set first-party session cookie.
          window.location.assign(destination);
          return;
        }
      } catch {
        // Resume is best-effort: on any failure the auth form stays usable.
      } finally {
        onSettle?.();
      }
    })();

    const timer = setTimeout(() => {
      cancelled = true;
      onSettle?.();
    }, RESUME_TIMEOUT_MS);
    return () => clearTimeout(timer);
    // `startedRef` guards re-runs; only the enable flag may start the resume.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}
