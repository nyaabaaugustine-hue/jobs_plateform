'use client';

import { useEffect, useState } from 'react';
import { absoluteDate, formatDate, formatRelativeDate } from '@/lib/format';

/**
 * Hydration-safe relative date: renders the absolute date on the server and
 * switches to the relative label after mount, with the absolute value in the
 * tooltip and for screen readers.
 */
export function RelativeDate({
  value,
  className,
}: {
  value: string | number | Date;
  className?: string;
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const label = now ? formatRelativeDate(value, now) : formatDate(value);

  return (
    <time
      dateTime={new Date(value).toISOString()}
      title={absoluteDate(value)}
      className={className}
      aria-label={absoluteDate(value)}
    >
      {label}
    </time>
  );
}

export default RelativeDate;
