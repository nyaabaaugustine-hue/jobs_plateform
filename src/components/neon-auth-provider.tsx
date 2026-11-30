'use client';

/**
 * Neon Auth (Better Auth on Neon Postgres) provider.
 *
 * Signs the user in through the Neon Auth client, then maps the Neon Auth
 * session onto the Postgres `users` profile via `/api/users/me` (Neon Auth
 * bearer token -> Postgres row + role).
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getAuthClient, resolveNeonJwt, neonAuthBaseUrl } from '@/lib/auth-client';
import type { UserRole } from '@/lib/types';

export interface NeonAuthUser {
  id: string;
  email?: string | null;
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  avatar?: string | null;
  image?: string | null;
}

interface NeonAuthContextValue {
  user: NeonAuthUser | null;
  role: UserRole | null;
  isUserLoading: boolean;
  userError: Error | null;
  isSigningIn: boolean;
  isSigningUp: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null; token: string | null }>;
  signUp: (input: {
    email: string;
    password: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    avatar?: string;
  }) => Promise<{ error: Error | null; token: string | null }>;
  signOut: () => Promise<{ error: Error | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: Error | null }>;
  resetPassword: (code: string, newPassword: string, email?: string) => Promise<{ error: Error | null }>;
  sendVerificationEmail: (email: string) => Promise<{ error: Error | null }>;
  verifyEmail: (code: string, email?: string) => Promise<{ error: Error | null }>;
}

const NeonAuthContext = createContext<NeonAuthContextValue | undefined>(undefined);

/** Turns opaque SDK/network failures into actionable deployment messages. */
function explainAuthError(error: unknown, fallback: string): Error {
  const raw =
    (error as { message?: unknown } | null)?.message ??
    (typeof error === 'string' ? error : '') ??
    '';
  const text = String(raw);

  if (/invalid[_ -]?origin|missing[_ -]?origin/i.test(text)) {
    return new Error(
      'This site is not trusted by Neon Auth. Add its origin in Neon Console → Auth → Configuration → Domains.',
    );
  }
  if (/failed to fetch|fetch failed|networkerror|load failed/i.test(text)) {
    return new Error(
      'Cannot reach Neon Auth. Check NEXT_PUBLIC_NEON_AUTH_URL and this site’s trusted domain.',
    );
  }
  return new Error(text || fallback);
}

export function NeonAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<NeonAuthUser | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [isUserLoading, setIsUserLoading] = useState(true);
  const [userError, setUserError] = useState<Error | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);

  const loadProfile = useCallback(async (token: string) => {
    const response = await fetch('/api/users/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    const data = (await response.json().catch(() => null)) as
      | { user?: NeonAuthUser; role?: UserRole; isAdmin?: boolean }
      | null;

    if (!response.ok) return null;

    setUser(data?.user ?? null);
    setRole(data?.role ?? null);
    return data ?? null;
  }, []);

  const refreshUser = useCallback(async () => {
    setIsUserLoading(true);
    setUserError(null);

    try {
      const authClient = await getAuthClient();
      const { data, error } = (await (authClient as any).getSession()) as unknown as {
        data: { session: { token: string } | null; user: NeonAuthUser | null } | null;
        error: unknown;
      };

      if (error || !data?.session?.token) {
        setUser(null);
        setRole(null);
        return;
      }

      const profile = await loadProfile(data.session.token);
      setUser(profile?.user ?? data.user ?? null);
      setRole(profile?.role ?? null);
    } catch (e) {
      setUserError(e instanceof Error ? e : new Error('Failed to load your session.'));
    } finally {
      setIsUserLoading(false);
    }
  }, [loadProfile]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setIsSigningIn(true);
      try {
        const authClient = (await getAuthClient()) as any;
        const { data, error } = (await authClient.signIn.email({
          email,
          password,
        })) as unknown as {
          data: { session?: { token: string } | null; token?: string; user: NeonAuthUser | null } | null;
          error: unknown;
        };

        // Sign-in only returns the opaque session token; upgrade to the
        // JWKS-verifiable JWT via getSession() before calling our APIs.
        const token = await resolveNeonJwt(
          authClient,
          data?.session?.token ?? data?.token ?? null,
        );

        if (error) {
          const err = explainAuthError(error, 'Sign in failed.');
          setUserError(err);
          return { error: err, token: null };
        }

        if (token) {
          const profile = await loadProfile(token);
          setUser(profile?.user ?? data?.user ?? null);
          setRole(profile?.role ?? null);
        } else {
          setUser(data?.user ?? null);
        }
        setIsUserLoading(false);
        return { error: null, token };
      } catch (e) {
        const err = explainAuthError(e, 'Sign in failed.');
        setUserError(err);
        return { error: err, token: null };
      } finally {
        setIsSigningIn(false);
      }
    },
    [loadProfile],
  );

  const signUp = useCallback(
    async (input: { email: string; password: string; name?: string; firstName?: string; lastName?: string; avatar?: string }) => {
      setIsSigningUp(true);
      try {
        const authClient = (await getAuthClient()) as any;
        const { data, error } = (await authClient.signUp.email({
          email: input.email,
          password: input.password,
          name: input.name ?? 'New user',
        })) as unknown as {
          data: { session?: { token: string } | null; token?: string; user: NeonAuthUser | null } | null;
          error: unknown;
        };

        // Same as sign-in: upgrade the opaque session token to the JWT that
        // /api/users/sync and /api/users/me verify against the Neon Auth JWKS.
        const token = await resolveNeonJwt(
          authClient,
          data?.session?.token ?? data?.token ?? null,
        );

        if (error) {
          const err = explainAuthError(error, 'Sign up failed.');
          setUserError(err);
          return { error: err, token: null };
        }

        if (token) {
          await fetch('/api/users/sync', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              firstName: input.firstName,
              lastName: input.lastName,
              name: input.name,
              avatar: input.avatar,
              role: 'jobSeeker',
            }),
          });
          const profile = await loadProfile(token);
          setUser(profile?.user ?? data?.user ?? null);
          setRole(profile?.role ?? null);
        } else {
          setUser(data?.user ?? null);
        }
        setIsUserLoading(false);
        return { error: null, token };
      } catch (e) {
        const err = explainAuthError(e, 'Sign up failed.');
        setUserError(err);
        return { error: err, token: null };
      } finally {
        setIsSigningUp(false);
      }
    },
    [loadProfile],
  );

  const signOut = useCallback(async (): Promise<{ error: Error | null }> => {
    try {
      const authClient = (await getAuthClient()) as any;
      await authClient.signOut();
    } catch {
      // Ignore local sign-out failures; the user state is cleared regardless.
    }
    try {
      await fetch('/api/auth/session', { method: 'DELETE' });
    } catch {
      // Even if the bridge call fails, clearing client state still signs out visually.
    }
    setUser(null);
    setRole(null);
    return { error: null };
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<{ error: Error | null }> => {
    try {
      const authClient = (await getAuthClient()) as any;
      // Try client method first
      try {
        const result = await authClient.emailOtp?.requestPasswordReset?.({ email });
        if (result?.error) {
          return { error: explainAuthError(result.error, 'Could not send reset code.') };
        }
        if (result && !result.error) {
          return { error: null };
        }
      } catch {
        // Fall through to direct fetch
      }

      // Fall back to direct fetch
      const res = await fetch(`${neonAuthBaseUrl}/email-otp/request-password-reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string; message?: string } | null;
        return { error: new Error(data?.error || data?.message || 'Could not send reset code.') };
      }
      return { error: null };
    } catch (e) {
      return { error: explainAuthError(e, 'Could not send reset code.') };
    }
  }, []);

  const resetPassword = useCallback(async (code: string, newPassword: string, email?: string): Promise<{ error: Error | null }> => {
    try {
      const authClient = (await getAuthClient()) as any;
      // Try client method first
      try {
        const result = await authClient.emailOtp?.resetPassword?.({ email: email || '', otp: code, newPassword });
        if (result?.error) {
          return { error: explainAuthError(result.error, 'Could not reset password.') };
        }
        if (result && !result.error) {
          return { error: null };
        }
      } catch {
        // Fall through to direct fetch
      }

      // Fall back to direct fetch
      const res = await fetch(`${neonAuthBaseUrl}/email-otp/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email || '', otp: code, newPassword }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string; message?: string } | null;
        return { error: new Error(data?.error || data?.message || 'Could not reset password.') };
      }
      return { error: null };
    } catch (e) {
      return { error: explainAuthError(e, 'Could not reset password.') };
    }
  }, []);

  const sendVerificationEmail = useCallback(async (email: string): Promise<{ error: Error | null }> => {
    try {
      const authClient = (await getAuthClient()) as any;
      // Try client method first
      try {
        const result = await authClient.emailOtp?.sendVerificationOtp?.({ email, type: 'email-verification' });
        if (result?.error) {
          return { error: explainAuthError(result.error, 'Could not send verification email.') };
        }
        if (result && !result.error) {
          return { error: null };
        }
      } catch {
        // Fall through to direct fetch
      }

      // Fall back to direct fetch
      const res = await fetch(`${neonAuthBaseUrl}/email-otp/send-verification-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, type: 'email-verification' }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string; message?: string } | null;
        return { error: new Error(data?.error || data?.message || 'Could not send verification email.') };
      }
      return { error: null };
    } catch (e) {
      return { error: explainAuthError(e, 'Could not send verification email.') };
    }
  }, []);

  const verifyEmail = useCallback(async (code: string, email?: string): Promise<{ error: Error | null }> => {
    try {
      const authClient = (await getAuthClient()) as any;
      // Try Better Auth client method first
      try {
        const result = await authClient.emailOtp?.verifyEmail?.({ email: email || '', otp: code });
        if (result?.error) {
          return { error: explainAuthError(result.error, 'Could not verify email.') };
        }
        if (result && !result.error) {
          return { error: null };
        }
      } catch {
        // Fall through to direct fetch
      }

      // Fall back to direct fetch to Neon Auth OTP endpoint
      const res = await fetch(`${neonAuthBaseUrl}/email-otp/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email || '', otp: code }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null) as { error?: string; message?: string } | null;
        return { error: new Error(data?.error || data?.message || 'Verification failed. Check your code and try again.') };
      }
      return { error: null };
    } catch (e) {
      return { error: explainAuthError(e, 'Could not verify email.') };
    }
  }, []);

  const value = useMemo<NeonAuthContextValue>(
    () => ({
      user,
      role,
      isUserLoading,
      userError,
      isSigningIn,
      isSigningUp,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      resetPassword,
      sendVerificationEmail,
      verifyEmail,
    }),
    [user, role, isUserLoading, userError, isSigningIn, isSigningUp, signIn, signUp, signOut, requestPasswordReset, resetPassword, sendVerificationEmail, verifyEmail],
  );

  return <NeonAuthContext.Provider value={value}>{children}</NeonAuthContext.Provider>;
}

export function useNeonAuth(): NeonAuthContextValue {
  const context = useContext(NeonAuthContext);
  if (context === undefined) {
    throw new Error('useNeonAuth must be used within a NeonAuthProvider.');
  }
  return context;
}
