'use client';

import { RouteError } from '@/components/shared/route-error';

export default function EmployerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      title="The employer area could not load"
      description="Your jobs and applicants are temporarily unavailable. Try again, or return home."
      error={error}
      reset={reset}
    />
  );
}
