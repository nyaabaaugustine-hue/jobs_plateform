
'use client';

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { PasswordInput } from '@/components/shared/password-input';
import { Loader2 } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';
import { AuthShell } from '@/components/shared/auth-shell';

/** Only same-origin absolute paths may be used as a post-login destination. */
function safeNextPath(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export default function LoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isResuming, setIsResuming] = useState(false);
    const [formError, setFormError] = useState('');
    const [emailError, setEmailError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [needsVerification, setNeedsVerification] = useState(false);
    const [isResendingVerification, setIsResendingVerification] = useState(false);
    // Set when the middleware bounced the user here with ?next=..., so we can
    // tell them where they'll land after signing in.
    const [returnTo, setReturnTo] = useState<string | null>(null);
    const resumeAttempted = useRef(false);

    const { toast } = useToast();
    const { signIn, sendVerificationEmail } = useNeonAuth();

    const validateEmail = (value: string) => {
        if (!value.trim()) return 'Email is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
        return '';
    };

    const validatePassword = (value: string) => {
        if (!value) return 'Password is required.';
        return '';
    };

    // Middleware sends guests here with ?next=/dashboard. If they are already
    // signed in to Neon Auth, bridge that session into our own cookie and go
    // back instead of showing a form that leads to a redirect loop.
    useEffect(() => {
        const next = safeNextPath(new URLSearchParams(window.location.search).get('next'));
        setReturnTo(next);
        if (resumeAttempted.current || !next) return;

        resumeAttempted.current = true;
        setIsResuming(true);
        void (async () => {
            try {
                const client = (await getAuthClient()) as {
                    getSession: (...args: any[]) => Promise<unknown>;
                };
                const token = await resolveNeonJwt(client);
                if (!token) return;

                const response = await fetch('/api/auth/session', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token }),
                });
                if (response.ok) window.location.assign(next);
            } catch {
                // Stay on the form; the user can sign in explicitly.
            } finally {
                setIsResuming(false);
            }
        })();
    }, []);

    const handleResendVerification = async () => {
        if (!email) {
            setFormError('Enter your email address first.');
            return;
        }
        setIsResendingVerification(true);
        try {
            const result = await sendVerificationEmail(email);
            if (result.error) {
                toast({
                    title: 'Could not resend',
                    description: result.error.message,
                    variant: 'destructive',
                });
            } else {
                toast({
                    title: 'Verification email sent',
                    description: 'Check your inbox for the verification link.',
                    variant: 'vibrant',
                });
            }
        } catch (err) {
            toast({
                title: 'Could not resend',
                description: err instanceof Error ? err.message : 'Please try again.',
                variant: 'destructive',
            });
        } finally {
            setIsResendingVerification(false);
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        setIsLoading(true);

        const { error, token } = await signIn(email, password);
        if (error) {
            const message = error.message || 'Unable to sign in. Please check your details and try again.';
            // Detect email verification required
            if (/verif|verify/i.test(message)) {
                setNeedsVerification(true);
            }
            setFormError(message);
            toast({
                title: 'Login Failed',
                description: message,
                variant: 'destructive',
            });
            setIsLoading(false);
            return;
        }

        toast({
            title: 'Identity Verified',
            description: 'Authenticating your role...',
            variant: 'vibrant',
        });

        if (!token) {
            setFormError('We could not verify your session. Please try again.');
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch('/api/users/me', {
                headers: { Authorization: `Bearer ${token}` },
                cache: 'no-store',
            });

            let destination = '/dashboard';
            if (response.ok) {
                const profile = await response.json() as { role?: string };
                switch (profile.role) {
                    case 'admin': destination = '/admin'; break;
                    case 'employer':
                    case 'recruiter':
                    case 'hiringManager': destination = '/employer'; break;
                    default: destination = '/dashboard';
                }
            }

            // Honour the `next` target set by the auth middleware, but only for
            // same-origin paths (never an absolute URL, never `//host`).
            const nextParam = safeNextPath(new URLSearchParams(window.location.search).get('next'));
            if (nextParam) destination = nextParam;

            // Establish a same-origin session cookie so server layouts and
            // middleware can see the sign-in (the Neon Auth cookie lives on
            // the auth server's domain and is invisible to localhost).
            const sessionResponse = await fetch('/api/auth/session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token }),
            });
            if (!sessionResponse.ok) {
                setFormError('Your session could not be saved. Please try again.');
                setIsLoading(false);
                return;
            }

            // Full navigation (not client-side push) so server layouts and
            // middleware re-read the newly set first-party session cookie.
            window.location.assign(destination);
        } catch (error: any) {
            console.error("Login failed:", error);
            setFormError('Unable to complete sign in. Please try again.');
            toast({
                title: 'Login Failed',
                description: 'Unable to complete sign in. Please try again.',
                variant: 'destructive',
            });
            setIsLoading(false);
        }
    };

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to Chapel Hill"
      subtitle="Access your dashboard, saved jobs and applications."
      showcaseImage="https://res.cloudinary.com/z43ds8bn/image/upload/v1795960292/celebration-education-graduation-student-success-learning-concept_53876-147438.jpg"
      showcaseAlt="Graduate celebrating a new career opportunity"
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            href={returnTo ? `/register?next=${encodeURIComponent(returnTo)}` : '/register'}
            className="font-semibold text-primary hover:underline"
          >
            Create one
          </Link>
          <span className="mx-2 text-muted-foreground">·</span>
          <Link
            href="/verify-email"
            className="font-semibold text-primary hover:underline"
          >
            Verify email
          </Link>
        </>
      }
    >
      <form onSubmit={handleLogin}>
        <div className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              aria-invalid={Boolean(emailError || formError)}
              aria-describedby={[emailError && 'login-email-error', formError && 'login-error'].filter(Boolean).join(' ') || undefined}
              onBlur={() => setEmailError(validateEmail(email))}
              onChange={e => { setEmail(e.target.value); setEmailError(''); setFormError(''); }}
              disabled={isLoading || isResuming}
            />
            <FormError id="login-email-error">{emailError}</FormError>
          </div>
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="password">Password</Label>
              <Link href="/forgot-password" className="ml-auto text-sm font-medium text-primary hover:underline">
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              aria-invalid={Boolean(passwordError || formError)}
              aria-describedby={[passwordError && 'login-password-error', formError && 'login-error'].filter(Boolean).join(' ') || undefined}
              onBlur={() => setPasswordError(validatePassword(password))}
              onChange={e => { setPassword(e.target.value); setPasswordError(''); setFormError(''); }}
              disabled={isLoading || isResuming}
            />
            <FormError id="login-password-error">{passwordError}</FormError>
          </div>
          <FormError id="login-error">{formError}</FormError>
          {needsVerification && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950">
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                Your email needs to be verified before you can sign in.
              </p>
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                Check your inbox for a verification link, or request a new one below.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleResendVerification}
                  disabled={isResendingVerification}
                >
                  {isResendingVerification && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isResendingVerification ? 'Sending…' : 'Resend verification email'}
                </Button>
                <Link
                  href="/verify-email"
                  className="inline-flex h-8 items-center rounded-md border border-input bg-background px-3 text-xs font-medium text-primary hover:bg-accent"
                >
                  Enter verification code
                </Link>
              </div>
            </div>
          )}
          {returnTo && (
            <p className="text-xs text-muted-foreground">
              You&apos;ll be taken back to the page you were viewing after signing in.
            </p>
          )}
          <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={isLoading || isResuming}>
            {(isLoading || isResuming) && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {isResuming ? 'Restoring session…' : isLoading ? 'Signing in…' : 'Sign in'}
          </Button>
        </div>
      </form>
    </AuthShell>
  )
}
