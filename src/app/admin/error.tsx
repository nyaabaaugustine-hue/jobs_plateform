'use client';

import { RouteError } from '@/components/shared/route-error';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      title="The admin area could not load"
      description="Platform data is temporarily unavailable. Try again, or return home."
      error={error}
      reset={reset}
    />
  );
}
