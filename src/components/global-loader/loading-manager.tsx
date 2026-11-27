'use client';

import { useEffect } from 'react';
import { useAppReady } from '@/context/loading-provider';

/**
 * Marks the app ready once the initial page has loaded (with a fallback for
 * stalled subresources). Does not lock scrolling or gate route changes —
 * route-level `loading.tsx` skeletons handle those.
 */
export function LoadingManager() {
  const { setIsReady } = useAppReady();

  useEffect(() => {
    const handleLoad = () => setIsReady(true);

    if (document.readyState === 'complete') {
      handleLoad();
    } else {
      window.addEventListener('load', handleLoad, { once: true });
    }

    const fallbackTimeout = window.setTimeout(handleLoad, 600);

    return () => {
      window.removeEventListener('load', handleLoad);
      window.clearTimeout(fallbackTimeout);
    };
  }, [setIsReady]);

  return null;
}
