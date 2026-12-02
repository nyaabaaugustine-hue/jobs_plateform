'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * useScrollReveal - Hook to get scroll reveal state for an element
 * @returns [ref, isVisible] - attached ref and visibility state
 */
export function useScrollReveal() {
  const elementRef = React.useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = React.useState(false);

  // Set up intersection observer
  React.useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    element.style.opacity = '0';
    element.style.transition = 'opacity 600ms ease-out';

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsVisible(true);
          element.style.opacity = '1';
        } else {
          setIsVisible(false);
          element.style.opacity = '0';
        }
      },
      {
        root: null,
        rootMargin: '0px 0px -50px 0px',
        threshold: 0.1,
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [elementRef]);

  // Create attached ref that maps to internal ref
  const attachedRef = React.useCallback((node: HTMLDivElement | null) => {
    elementRef.current = node;
  }, []);

  return [attachedRef, isVisible];
}

/**
 * ScrollReveal - Component that reveals content when scrolled into view
 */
export interface ScrollRevealProps extends React.HTMLAttributes<HTMLElement> {
  /** Delay before animation starts (ms) */
  delay?: number;
  /** Duration of the animation (ms) */
  duration?: number;
  /** Distance the element travels during reveal */
  distance?: string;
  /** Whether the element should reset on re-visible */
  reset?: boolean;
  /** Once visible (debounces re-triggering) */
  once?: boolean;
}

export const ScrollReveal = React.forwardRef<
  HTMLElement,
  ScrollRevealProps
>(({ className, delay = 0, duration = 600, distance = '20px', reset = false, once = true, children, ...props }, ref) => {
  const elementRef = React.useRef<HTMLDivElement>(null);

  // Merge external ref into internal ref
  React.useEffect(() => {
    if (ref && 'current' in ref) {
      (ref.current as HTMLDivElement | null) = elementRef.current;
    }
  }, [ref]);

  // Set up intersection observer with delay
  React.useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    // Apply delayed styles
    setTimeout(() => {
      element.style.opacity = '0';
      element.style.transition = `opacity ${duration}ms ease-out, transform ${duration}ms ease-out`;
      element.style.transform = `translateY(${distance})`;
    }, delay);

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          element.style.opacity = '1';
          element.style.transform = 'translateY(0)';
          if (!once && reset) {
            element.style.opacity = '0';
            element.style.transform = `translateY(${distance})`;
          }
        } else if (!once && reset) {
          element.style.opacity = '0';
          element.style.transform = `translateY(${distance})`;
        }
      },
      {
        root: null,
        rootMargin: '0px 0px -50px 0px',
        threshold: 0.1,
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [elementRef, duration, distance, once, reset]);

  return (
    <div
      ref={elementRef}
      className={cn(
        'transition-all',
        'data-[state=visible]:opacity-100 data-[state=visible]:transform-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
});

ScrollReveal.displayName = 'ScrollReveal';