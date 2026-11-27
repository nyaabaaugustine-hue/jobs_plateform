'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type PasswordStrength = {
  score: number;
  label: string;
  barClass: string;
};

/** Simple client-side estimate; the server remains the source of truth. */
export function getPasswordStrength(password: string): PasswordStrength {
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  const levels: PasswordStrength[] = [
    { score: 0, label: 'Very weak', barClass: 'bg-destructive' },
    { score: 1, label: 'Weak', barClass: 'bg-orange-500' },
    { score: 2, label: 'Fair', barClass: 'bg-amber-500' },
    { score: 3, label: 'Good', barClass: 'bg-emerald-500' },
    { score: 4, label: 'Strong', barClass: 'bg-emerald-600' },
  ];

  return levels[Math.min(score, 4)];
}

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, 'type'> & {
  showStrength?: boolean;
};

/** Password field with an accessible show/hide toggle and optional strength meter. */
export function PasswordInput({ showStrength = false, className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const value = typeof props.value === 'string' ? props.value : '';
  const strength = showStrength ? getPasswordStrength(value) : null;

  return (
    <>
      <div className="relative">
        <Input
          {...props}
          type={visible ? 'text' : 'password'}
          className={cn('pr-11', className)}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute right-0 top-0 h-full w-11 rounded-l-none text-muted-foreground hover:text-foreground"
          tabIndex={0}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </Button>
      </div>
      {strength && value.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={cn(
                  'h-1.5 flex-1 rounded-full bg-muted',
                  index <= strength.score - 1 && strength.barClass,
                )}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Password strength: <span className="font-medium text-foreground">{strength.label}</span>
          </p>
        </div>
      )}
    </>
  );
}
