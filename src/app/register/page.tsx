'use client';

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { useResumeSession } from '@/hooks/use-auth-resume';
import { homePathForRole } from '@/lib/role-home';
import { PasswordInput } from '@/components/shared/password-input';
import { Loader2 } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';
import { AuthShell } from '@/components/shared/auth-shell';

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

export default function RegisterPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');
    const [emailError, setEmailError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [returnTo, setReturnTo] = useState<string | null>(null);
    
    const { toast } = useToast();
    const { signUp, sendVerificationEmail, user, role, isUserLoading } = useNeonAuth();

    useEffect(() => {
        setReturnTo(safeNextPath(new URLSearchParams(window.location.search).get('next')));
    }, []);

    // A visitor who already has a live Neon Auth session but opens /register
    // (bookmark, back button) lands in their dashboard, not on this form.
    // Best effort: on any failure the registration form stays usable.
    useResumeSession({
        enabled: !isUserLoading && Boolean(user) && !isLoading,
        getDestination: () =>
            safeNextPath(new URLSearchParams(window.location.search).get('next')) ??
            homePathForRole(role),
    });

    const validateEmail = (value: string) => {
        if (!value.trim()) return 'Email is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
        return '';
    };

    const validatePassword = (value: string) => {
        if (!value) return 'Password is required.';
        if (value.length < 6) return 'Password must be at least 6 characters long.';
        return '';
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        const nextPath = safeNextPath(new URLSearchParams(window.location.search).get('next'));
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setFormError('Enter a valid email address.');
            return;
        }
        if (password.length < 6) {
            setFormError('Password must be at least 6 characters long.');
            return;
        }

        setIsLoading(true);

        const { error, token } = await signUp({
            email,
            password,
            name: `${firstName} ${lastName}`.trim(),
            firstName,
            lastName,
            avatar: `avatar-${Math.floor(Math.random() * 15) + 1}`,
        });

        if (error) {
            setFormError(error.message || 'Unable to create your account. Please try again.');
            toast({
                title: 'Registration Failed',
                description: error.message,
                variant: 'destructive',
            });
            setIsLoading(false);
            return;
        }

        // Send verification email (fire-and-forget)
        void sendVerificationEmail(email).catch(() => {
            // Silently fail — user can request resend from login page
        });

        if (token) {
            try {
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
            } catch {
                setFormError('Your session could not be saved. Please try again.');
                setIsLoading(false);
                return;
            }
        }

        toast({
            title: 'Account Created!',
            description: token
                ? "You've been successfully registered. Redirecting..."
                : 'Please sign in with your new account.',
            variant: 'vibrant',
        });

        // Full navigation so the first-party session cookie is visible to
        // middleware and server layouts on the very next request.
        const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login';
        window.location.assign(token ? (nextPath ?? '/dashboard') : loginHref);
    };

  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your account"
      subtitle="Build a profile, save roles and apply to verified employers in minutes."
      showcaseImage="https://res.cloudinary.com/z43ds8bn/image/upload/v1795938390/hands-young-african-american-male-applicant-passing-documents-passport_236854-55700.jpg"
      showcaseAlt="Applicant handing documents to a recruiter"
      footer={
        <>
          Already have an account?{' '}
          <Link
            href={returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : '/login'}
            className="font-semibold text-primary hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleRegister}>
        <div className="grid gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="first-name">First name</Label>
              <Input
                id="first-name"
                name="given-name"
                autoComplete="given-name"
                placeholder="Max"
                required
                value={firstName}
                onChange={e => { setFirstName(e.target.value); setFormError(''); }}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="last-name">Last name</Label>
              <Input
                id="last-name"
                name="family-name"
                autoComplete="family-name"
                placeholder="Robinson"
                required
                value={lastName}
                onChange={e => { setLastName(e.target.value); setFormError(''); }}
              />
            </div>
          </div>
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
              aria-describedby={[emailError && 'register-email-error', formError && 'register-error'].filter(Boolean).join(' ') || undefined}
              onBlur={() => setEmailError(validateEmail(email))}
              onChange={e => { setEmail(e.target.value); setEmailError(''); setFormError(''); }}
            />
            <FormError id="register-email-error">{emailError}</FormError>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="new-password"
              required
              value={password}
              aria-invalid={Boolean(passwordError || formError)}
              aria-describedby={[passwordError && 'register-password-error', formError && 'register-error'].filter(Boolean).join(' ') || undefined}
              onBlur={() => setPasswordError(validatePassword(password))}
              onChange={e => { setPassword(e.target.value); setPasswordError(''); setFormError(''); }}
              showStrength
              disabled={isLoading}
            />
            <FormError id="register-password-error">{passwordError}</FormError>
          </div>
          <FormError id="register-error">{formError}</FormError>
          <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {isLoading ? 'Creating account…' : 'Create account'}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            By creating an account you agree to our{' '}
            <Link href="/terms" className="font-medium text-foreground/80 hover:underline">Terms</Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-medium text-foreground/80 hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </form>
    </AuthShell>
  )
}
