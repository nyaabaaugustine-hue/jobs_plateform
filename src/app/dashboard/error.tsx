'use client';

import { RouteError } from '@/components/shared/route-error';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      title="Your dashboard could not load"
      description="Your applications and recommendations are temporarily unavailable. Try again, or return home."
      error={error}
      reset={reset}
    />
  );
}
