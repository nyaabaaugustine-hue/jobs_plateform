'use client';

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useState } from 'react';
import { MailCheck, Loader2 } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';
import { AuthShell } from '@/components/shared/auth-shell';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { useToast } from '@/hooks/use-toast';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');

    const { requestPasswordReset } = useNeonAuth();
    const { toast } = useToast();

    const validateEmail = (value: string) => {
        if (!value.trim()) return 'Email is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
        return '';
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const error = validateEmail(email);
        if (error) {
            setEmailError(error);
            return;
        }

        setIsLoading(true);
        setFormError('');

        try {
            const result = await requestPasswordReset(email);
            if (result.error) {
                setFormError(result.error.message);
                toast({
                    title: 'Reset request failed',
                    description: result.error.message,
                    variant: 'destructive',
                });
                return;
            }

            setSubmitted(true);
            toast({
                title: 'Reset code sent',
                description: 'Check your inbox for a password reset code.',
                variant: 'vibrant',
            });
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Could not send reset code. Please try again.';
            setFormError(message);
            toast({
                title: 'Reset request failed',
                description: message,
                variant: 'destructive',
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
      <AuthShell
        eyebrow="Account recovery"
        title={submitted ? 'Check your inbox' : 'Reset your password'}
        subtitle={
          submitted
            ? 'We’ve sent a password reset code to your email. Enter the code and choose a new password.'
            : 'Enter the email associated with your account and we’ll send you a reset code.'
        }
        footer={
          <>
            Remembered it?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Back to sign in
            </Link>
          </>
        }
      >
        {submitted ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-lg border border-success-border bg-success-bg p-4">
              <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
              <p role="status" className="text-sm text-foreground">
                If an account exists for <span className="font-semibold">{email}</span>, a reset code will be
                sent to your email. Check your inbox (and spam folder) for the reset code.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full text-sm font-semibold"
              onClick={() => setSubmitted(false)}
            >
              Use a different email
            </Button>
            <div className="text-center">
              <Link
                href={`/reset-password?email=${encodeURIComponent(email)}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                Enter reset code →
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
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
                  aria-describedby={[emailError && 'forgot-email-error', formError && 'forgot-error'].filter(Boolean).join(' ') || undefined}
                  onBlur={() => setEmailError(validateEmail(email))}
                  onChange={e => { setEmail(e.target.value); setEmailError(''); setFormError(''); }}
                  disabled={isLoading}
                />
                <FormError id="forgot-email-error">{emailError}</FormError>
              </div>
              <FormError id="forgot-error">{formError}</FormError>
              <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {isLoading ? 'Sending…' : 'Send reset code'}
              </Button>
            </div>
          </form>
        )}
      </AuthShell>
    )
}