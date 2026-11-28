'use client';

import type { ComponentProps, MouseEventHandler } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { canPostJobs, homePathForRole } from '@/lib/role-home';

type PostJobButtonProps = ComponentProps<typeof Button>;

/**
 * Industry-standard auth gate for the "Post a job" call to action.
 *
 * - Signed out  -> sign-in page, returning to the post-job form afterwards.
 * - Admin       -> the admin post-job form.
 * - Everyone else -> their dashboard (only administrators post jobs).
 */
export default function PostJobButton({
  children,
  onClick,
  disabled,
  ...props
}: PostJobButtonProps) {
  const router = useRouter();
  const { user, role, isUserLoading } = useNeonAuth();
  const { toast } = useToast();

  const handleClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    onClick?.(event);
    if (isUserLoading) return;

    const postJobPath = '/admin/jobs/new';

    if (!user) {
      router.push(`/login?next=${encodeURIComponent(postJobPath)}`);
      return;
    }

    if (canPostJobs(role)) {
      router.push(postJobPath);
      return;
    }

    toast({
      title: 'Admin access required',
      description:
        'Only administrators can post jobs. Taking you to your dashboard.',
    });
    router.push(homePathForRole(role));
  };

  return (
    <Button {...props} onClick={handleClick} disabled={isUserLoading || disabled}>
      {children ?? 'Post a job'}
    </Button>
  );
}
