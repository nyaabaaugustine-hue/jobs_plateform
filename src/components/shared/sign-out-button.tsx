'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { cn } from '@/lib/utils';

/** Real auth sign-out for every dashboard shell (no more `/login` links). */
export function SignOutButton({
  showLabel = false,
  className,
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const { signOut } = useNeonAuth();
  const [pending, setPending] = useState(false);

  const handleSignOut = async () => {
    if (pending) return;
    setPending(true);
    await signOut();
    setPending(false);
    router.push('/');
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? 'default' : 'icon'}
      className={cn(
        'text-muted-foreground hover:bg-secondary hover:text-destructive',
        showLabel ? 'h-11 justify-start rounded-xl text-sm font-semibold' : 'h-10 w-10 rounded-xl',
        className,
      )}
      onClick={handleSignOut}
      disabled={pending}
      aria-label={showLabel ? undefined : 'Sign out'}
    >
      {pending ? (
        <Loader2 className={cn('animate-spin', showLabel && 'mr-2')} aria-hidden="true" />
      ) : (
        <LogOut className={cn(showLabel && 'mr-2')} aria-hidden="true" />
      )}
      {showLabel ? (pending ? 'Signing out…' : 'Sign out') : null}
    </Button>
  );
}

export default SignOutButton;
