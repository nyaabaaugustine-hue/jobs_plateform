'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * One anchored stack for every floating action.
 *
 * Children are laid out top-to-bottom in normal flow and the container is
 * pinned to the viewport edge, so a taller notice (or a newly visible button)
 * pushes the widgets above it instead of covering them. Only the widgets
 * themselves opt back into pointer events, leaving the gaps click-through.
 */
export default function FloatingDock({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'pointer-events-none fixed bottom-3 right-3 z-[95] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6',
        className,
      )}
    >
      {children}
    </div>
  );
}
