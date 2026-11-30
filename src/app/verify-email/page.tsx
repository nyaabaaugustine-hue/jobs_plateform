'use client';

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useState, useEffect } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';
import { AuthShell } from '@/components/shared/auth-shell';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { neonAuthBaseUrl } from '@/lib/auth-client';
import { useToast } from '@/hooks/use-toast';
import { useRouter, useSearchParams } from 'next/navigation';

export default function VerifyEmailPage() {
    const [token, setToken] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');
    const [success, setSuccess] = useState(false);

    const { verifyEmail } = useNeonAuth();
    const { toast } = useToast();
    const router = useRouter();
    const searchParams = useSearchParams();

    // Auto-fill token from URL query param (Neon Auth sends ?token=xxx)
    useEffect(() => {
        const urlToken = searchParams.get('token');
        if (urlToken) {
            setToken(urlToken);
            // Auto-verify if token is in URL
            void (async () => {
                setIsLoading(true);
                try {
                    const res = await fetch(`${neonAuthBaseUrl}/verify-email?token=${encodeURIComponent(urlToken)}`, {
                        method: 'GET',
                        credentials: 'include',
                    });
                    if (res.ok) {
                        setSuccess(true);
                        toast({
                            title: 'Email verified',
                            description: 'Your email has been verified successfully.',
                            variant: 'vibrant',
                        });
                        setTimeout(() => {
                            router.push('/login');
                        }, 2000);
                    } else {
                        const data = await res.json().catch(() => null) as { error?: string; message?: string } | null;
                        setFormError(data?.error || data?.message || 'Verification failed. The token may be expired or invalid.');
                    }
                } catch (err) {
                    setFormError(err instanceof Error ? err.message : 'Could not verify email.');
                } finally {
                    setIsLoading(false);
                }
            })();
        }
    }, [searchParams]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');

        if (!token) {
            setFormError('Verification token is required. Check your email for the verification link.');
            return;
        }

        setIsLoading(true);

        try {
            const result = await verifyEmail(token);
            if (result.error) {
                setFormError(result.error.message);
                toast({
                    title: 'Verification failed',
                    description: result.error.message,
                    variant: 'destructive',
                });
                return;
            }

            setSuccess(true);
            toast({
                title: 'Email verified',
                description: 'Your email has been verified successfully.',
                variant: 'vibrant',
            });

            // Redirect to login after 2 seconds
            setTimeout(() => {
                router.push('/login');
            }, 2000);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Could not verify email. Please try again.';
            setFormError(message);
            toast({
                title: 'Verification failed',
                description: message,
                variant: 'destructive',
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
      <AuthShell
        eyebrow="Email verification"
        title={success ? 'Email verified' : 'Verify your email'}
        subtitle={
          success
            ? 'Your email has been verified. Redirecting to sign in…'
            : 'Enter the verification token from your email to verify your account.'
        }
        footer={
          <>
            Need a new verification email?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </>
        }
      >
        {success ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-lg border border-success-border bg-success-bg p-4">
              <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
              <p role="status" className="text-sm text-foreground">
                Your email has been successfully verified. You will be redirected to the sign-in page.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {isLoading && !token && (
              <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Verifying your email…
              </div>
            )}
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950">
              <p className="text-sm font-medium text-blue-800 dark:text-blue-200">
                How to verify your email
              </p>
              <p className="mt-1 text-xs text-blue-700 dark:text-blue-300">
                1. Check your inbox for a verification email from Neon Auth
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                2. Click the verification link in the email
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                3. You will be automatically redirected here and verified
              </p>
              <p className="mt-2 text-xs text-blue-700 dark:text-blue-300">
                If you didn't receive an email, you can request a new one from the login page.
              </p>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="grid gap-5">
                <div className="grid gap-2">
                  <Label htmlFor="token">Verification token (optional)</Label>
                  <Input
                    id="token"
                    name="token"
                    type="text"
                    placeholder="Paste the token from your email link"
                    value={token}
                    aria-invalid={Boolean(formError)}
                    onChange={e => { setToken(e.target.value); setFormError(''); }}
                    disabled={isLoading}
                  />
                  <p className="text-xs text-muted-foreground">
                    This is usually filled automatically when you click the link in your email.
                  </p>
                </div>
                <FormError id="verify-error">{formError}</FormError>
                <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={isLoading || !token}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                  {isLoading ? 'Verifying…' : 'Verify email'}
                </Button>
              </div>
            </form>
            <div className="text-center">
              <Link
                href="/login"
                className="text-sm font-medium text-primary hover:underline"
              >
                Back to sign in
              </Link>
            </div>
          </div>
        )}
      </AuthShell>
    )
}