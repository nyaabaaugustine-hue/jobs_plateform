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
 * - Employer    -> the post-job form.
 * - Job seeker  -> their dashboard (they cannot post jobs).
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

    const postJobPath = '/employer/jobs/new';

    if (!user) {
      router.push(`/login?next=${encodeURIComponent(postJobPath)}`);
      return;
    }

    if (canPostJobs(role)) {
      router.push(postJobPath);
      return;
    }

    toast({
      title: 'Employer account required',
      description:
        'Posting a job needs an employer account, so we are taking you to your dashboard.',
    });
    router.push(homePathForRole(role));
  };

  return (
    <Button {...props} onClick={handleClick} disabled={isUserLoading || disabled}>
      {children ?? 'Post a job'}
    </Button>
  );
}
