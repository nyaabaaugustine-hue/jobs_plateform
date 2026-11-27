'use client';

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';
import { AuthShell } from '@/components/shared/auth-shell';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const validateEmail = (value: string) => {
        if (!value.trim()) return 'Email is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
        return '';
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const error = validateEmail(email);
        if (error) {
            setEmailError(error);
            return;
        }
        setSubmitted(true);
    };

    return (
      <AuthShell
        eyebrow="Account recovery"
        title={submitted ? 'Check your inbox' : 'Reset your password'}
        subtitle={
          submitted
            ? 'We\u2019ve noted your request. Follow the link in the email to choose a new password.'
            : 'Enter the email associated with your account and we\u2019ll send you a reset link.'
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
                If an account exists for <span className="font-semibold">{email}</span>, a reset link will be
                sent once password reset delivery is enabled.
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
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'forgot-email-error' : undefined}
                  onBlur={() => setEmailError(validateEmail(email))}
                  onChange={e => { setEmail(e.target.value); setEmailError(''); }}
                />
                <FormError id="forgot-email-error">{emailError}</FormError>
              </div>
              <Button type="submit" className="h-11 w-full text-sm font-semibold">
                Send reset link
              </Button>
            </div>
          </form>
        )}
      </AuthShell>
    )
}
