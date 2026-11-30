'use client';

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useState, useEffect } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';
import { AuthShell } from '@/components/shared/auth-shell';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { useToast } from '@/hooks/use-toast';
import { PasswordInput } from '@/components/shared/password-input';
import { useRouter, useSearchParams } from 'next/navigation';

export default function ResetPasswordPage() {
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [success, setSuccess] = useState(false);

    const { resetPassword } = useNeonAuth();
    const { toast } = useToast();
    const router = useRouter();
    const searchParams = useSearchParams();

    // Auto-fill email from URL query param
    useEffect(() => {
        const urlEmail = searchParams.get('email');
        if (urlEmail) setEmail(urlEmail);
    }, [searchParams]);

    const validatePassword = (value: string) => {
        if (!value) return 'Password is required.';
        if (value.length < 6) return 'Password must be at least 6 characters long.';
        return '';
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');

        if (!email) {
            setFormError('Email is required.');
            return;
        }

        if (!code || code.length < 6) {
            setFormError('Enter the 6-digit reset code from your email.');
            return;
        }

        const pwError = validatePassword(newPassword);
        if (pwError) {
            setPasswordError(pwError);
            return;
        }

        if (newPassword !== confirmPassword) {
            setFormError('Passwords do not match.');
            return;
        }

        setIsLoading(true);

        try {
            const result = await resetPassword(code, newPassword, email);
            if (result.error) {
                setFormError(result.error.message);
                toast({
                    title: 'Password reset failed',
                    description: result.error.message,
                    variant: 'destructive',
                });
                return;
            }

            setSuccess(true);
            toast({
                title: 'Password reset successful',
                description: 'You can now sign in with your new password.',
                variant: 'vibrant',
            });

            setTimeout(() => {
                router.push('/login');
            }, 2000);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Could not reset password. Please try again.';
            setFormError(message);
            toast({
                title: 'Password reset failed',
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
        title={success ? 'Password reset' : 'Choose a new password'}
        subtitle={
          success
            ? 'Your password has been updated. Redirecting to sign in…'
            : 'Enter the reset code from your email and choose a new password.'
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
        {success ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-lg border border-success-border bg-success-bg p-4">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
              <p role="status" className="text-sm text-foreground">
                Your password has been successfully reset. You will be redirected to the sign-in page.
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
                <Label htmlFor="code">6-digit reset code</Label>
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
                  Check your inbox for the 6-digit reset code sent by Neon Auth.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-password">New password</Label>
                <PasswordInput
                  id="new-password"
                  name="new-password"
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  aria-invalid={Boolean(passwordError || formError)}
                  aria-describedby={[passwordError && 'reset-password-error', formError && 'reset-error'].filter(Boolean).join(' ') || undefined}
                  onBlur={() => setPasswordError(validatePassword(newPassword))}
                  onChange={e => { setNewPassword(e.target.value); setPasswordError(''); setFormError(''); }}
                  showStrength
                  disabled={isLoading}
                />
                <FormError id="reset-password-error">{passwordError}</FormError>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <PasswordInput
                  id="confirm-password"
                  name="confirm-password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  aria-invalid={Boolean(formError)}
                  onChange={e => { setConfirmPassword(e.target.value); setFormError(''); }}
                  disabled={isLoading}
                />
              </div>
              <FormError id="reset-error">{formError}</FormError>
              <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={isLoading || !email || code.length < 6}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {isLoading ? 'Resetting…' : 'Reset password'}
              </Button>
            </div>
          </form>
        )}
      </AuthShell>
    )
}