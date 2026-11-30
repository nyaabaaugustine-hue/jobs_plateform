'use client';

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';
import { AuthShell } from '@/components/shared/auth-shell';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';

export default function VerifyEmailPage() {
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');
    const [success, setSuccess] = useState(false);

    const { verifyEmail, sendVerificationEmail } = useNeonAuth();
    const { toast } = useToast();
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');

        if (!email) {
            setFormError('Email is required.');
            return;
        }

        if (!code || code.length < 6) {
            setFormError('Enter the 6-digit verification code from your email.');
            return;
        }

        setIsLoading(true);

        try {
            const result = await verifyEmail(code, email);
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

    const handleResend = async () => {
        if (!email) {
            setFormError('Enter your email address first.');
            return;
        }
        setIsLoading(true);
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
                    title: 'Verification code sent',
                    description: 'Check your inbox for the 6-digit code.',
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
            : 'Enter the 6-digit code sent to your email to verify your account.'
        }
        footer={
          <>
            Need a new code?{' '}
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
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  value={email}
                  aria-invalid={Boolean(formError)}
                  onChange={e => { setEmail(e.target.value); setFormError(''); }}
                  disabled={isLoading}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="code">6-digit verification code</Label>
                <Input
                  id="code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="123456"
                  required
                  value={code}
                  aria-invalid={Boolean(formError)}
                  onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setFormError(''); }}
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  Check your inbox for the 6-digit code sent by Neon Auth.
                </p>
              </div>
              <FormError id="verify-error">{formError}</FormError>
              <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={isLoading || !email || code.length < 6}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {isLoading ? 'Verifying…' : 'Verify email'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full text-sm font-semibold"
                onClick={handleResend}
                disabled={isLoading || !email}
              >
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Resend verification code
              </Button>
            </div>
          </form>
        )}
      </AuthShell>
    )
}