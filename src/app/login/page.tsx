
'use client';

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import Image from "next/image"
import { PlaceHolderImages } from "@/lib/placeholder-images"
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { PasswordInput } from '@/components/shared/password-input';
import { Loader2 } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';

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
    const heroImage = PlaceHolderImages.find((p) => p.id === 'hero-main');

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isResuming, setIsResuming] = useState(false);
    const [formError, setFormError] = useState('');
    const resumeAttempted = useRef(false);

    const { toast } = useToast();
    const { signIn } = useNeonAuth();

    // Middleware sends guests here with ?next=/dashboard. If they are already
    // signed in to Neon Auth, bridge that session into our own cookie and go
    // back instead of showing a form that leads to a redirect loop.
    useEffect(() => {
        if (resumeAttempted.current) return;
        const next = safeNextPath(new URLSearchParams(window.location.search).get('next'));
        if (!next) return;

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

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        setIsLoading(true);

        const { error, token } = await signIn(email, password);
        if (error) {
            const message = error.message || 'Unable to sign in. Please check your details and try again.';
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
      <main id="main-content" className="flex-1 flex items-center justify-center p-4 relative min-h-[calc(100svh-120px)]">
        {heroImage && (
            <Image
              src={heroImage.imageUrl}
              alt={heroImage.description}
              fill
              className="object-cover z-0"
              priority
              sizes="100vw"
            />
          )}
        <div className="absolute inset-0 bg-black/50 z-10" />
        <div className="relative z-20 w-full">
            <Card className="w-full max-w-lg mx-auto bg-card/95 backdrop-blur-lg border border-border shadow-2xl">
            <CardHeader className="text-center">
                <CardTitle className="text-2xl font-black font-headline text-foreground uppercase tracking-wider">Welcome Back</CardTitle>
                <CardDescription className="text-muted-foreground font-bold font-headline mt-2 leading-relaxed">
                  Sign in with your Neon account to access your dashboard.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleLogin}>
                    <div className="grid gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="m@example.com"
                        required
                        value={email}
                        aria-invalid={Boolean(formError)}
                        aria-describedby={formError ? 'login-error' : undefined}
                        onChange={e => { setEmail(e.target.value); setFormError(''); }}
                        disabled={isLoading || isResuming}
                        />
                    </div>
                    <div className="grid gap-2">
                        <div className="flex items-center">
                        <Label htmlFor="password">Password</Label>
                        <Link href="#" className="ml-auto inline-block text-sm text-primary hover:underline">
                            Forgot?
                        </Link>
                        </div>
                        <PasswordInput
                          id="password"
                          name="password"
                          autoComplete="current-password"
                          required
                          value={password}
                          aria-invalid={Boolean(formError)}
                          aria-describedby={formError ? 'login-error' : undefined}
                          onChange={e => { setPassword(e.target.value); setFormError(''); }}
                          disabled={isLoading || isResuming}
                        />
                    </div>
                    <FormError id="login-error">{formError}</FormError>
                    <Button type="submit" className="w-full bg-primary font-black uppercase tracking-widest h-12" disabled={isLoading || isResuming}>
                        {(isLoading || isResuming) && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                        {isResuming ? 'Restoring session...' : isLoading ? 'Processing...' : 'Login'}
                    </Button>
                    </div>
                </form>

                <div className="mt-6 text-center text-sm font-medium text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link href="/register" className="font-black text-primary hover:underline uppercase tracking-wider">
                    Sign Up
                </Link>
                </div>
            </CardContent>
            </Card>
        </div>
      </main>
  )
}
