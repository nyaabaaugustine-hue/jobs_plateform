'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * Fixed bottom bars (mobile navigation, sticky apply bar, etc.) register here
 * so every other floating surface can reserve the same space instead of
 * covering them. The largest visible surface wins.
 */
const surfaces = new Map<HTMLElement, number>();
let currentOffset = 0;

export const FLOATING_BOTTOM_OFFSET_EVENT = 'floating-bottom-offset-change';

function recompute() {
  let next = 0;
  for (const value of surfaces.values()) {
    next = Math.max(next, value);
  }
  if (next === currentOffset) return;

  currentOffset = next;
  const root = document.documentElement;
  if (next === 0) {
    root.style.removeProperty('--floating-bottom-offset');
  } else {
    root.style.setProperty('--floating-bottom-offset', `${next}px`);
  }
  window.dispatchEvent(new CustomEvent(FLOATING_BOTTOM_OFFSET_EVENT, { detail: next }));
}

export function registerFloatingBottomSurface(element: HTMLElement | null) {
  if (!element || typeof window === 'undefined') return () => {};

  const measure = () => {
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const visible =
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      rect.width > 0 &&
      rect.height > 0;
    const bottomInset = Number.parseFloat(style.bottom) || 0;

    surfaces.set(element, visible ? Math.max(0, Math.ceil(rect.height + bottomInset)) : 0);
    recompute();
  };

  measure();

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  observer?.observe(element);
  window.addEventListener('resize', measure);

  return () => {
    observer?.disconnect();
    window.removeEventListener('resize', measure);
    surfaces.delete(element);
    recompute();
  };
}

export function useFloatingBottomSurface<T extends HTMLElement>() {
  const cleanupRef = useRef<(() => void) | null>(null);

  const setRef = useCallback((element: T | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (element) {
      cleanupRef.current = registerFloatingBottomSurface(element);
    }
  }, []);

  useEffect(() => () => cleanupRef.current?.(), []);

  return setRef;
}
