'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { FLOATING_BOTTOM_OFFSET_EVENT } from '@/lib/floating-bottom';
import { cn } from '@/lib/utils';

/**
 * One anchored stack for every floating action.
 *
 * Children are laid out top-to-bottom in normal flow and the container is
 * pinned to the vertical middle of the right viewport edge, so the stack
 * stays centered while the page scrolls up or down (plan item 101). A taller
 * notice (or a newly visible button) grows the stack symmetrically around
 * the middle instead of covering other widgets. Only the widgets themselves
 * opt back into pointer events, leaving the gaps click-through.
 *
 * The measured height is published as `--dock-height` so other fixed surfaces
 * (notably the sponsored panel) can account for the dock on small screens.
 */
export default function FloatingDock({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;

    const publishMeasurements = () => {
      const root = document.documentElement;
      const height = Math.ceil(dock.getBoundingClientRect().height);
      const offset =
        Number.parseFloat(window.getComputedStyle(root).getPropertyValue('--floating-bottom-offset')) || 0;

      root.style.setProperty('--dock-height', `${height}px`);
      root.style.setProperty('--dock-top-clearance', `${Math.ceil(height + offset)}px`);
    };

    publishMeasurements();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publishMeasurements);
    observer?.observe(dock);
    window.addEventListener('resize', publishMeasurements);
    window.addEventListener(FLOATING_BOTTOM_OFFSET_EVENT, publishMeasurements);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publishMeasurements);
      window.removeEventListener(FLOATING_BOTTOM_OFFSET_EVENT, publishMeasurements);
      document.documentElement.style.removeProperty('--dock-height');
      document.documentElement.style.removeProperty('--dock-top-clearance');
    };
  }, []);

  return (
    <div
      ref={dockRef}
      className={cn(
        'pointer-events-none fixed right-3 top-1/2 z-[95] flex max-h-[calc(100dvh-3rem)] -translate-y-1/2 flex-col-reverse items-end gap-3 overflow-visible sm:right-6',
        className,
      )}
    >
      {children}
    </div>
  );
}
