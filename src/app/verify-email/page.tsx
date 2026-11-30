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
        if (urlToken) setToken(urlToken);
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
          <form onSubmit={handleSubmit}>
            <div className="grid gap-5">
              <div className="grid gap-2">
                <Label htmlFor="token">Verification token</Label>
                <Input
                  id="token"
                  name="token"
                  type="text"
                  placeholder="Paste the token from your email"
                  required
                  value={token}
                  aria-invalid={Boolean(formError)}
                  onChange={e => { setToken(e.target.value); setFormError(''); }}
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  This token is included in the verification link sent to your email.
                </p>
              </div>
              <FormError id="verify-error">{formError}</FormError>
              <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {isLoading ? 'Verifying…' : 'Verify email'}
              </Button>
            </div>
          </form>
        )}
      </AuthShell>
    )
}