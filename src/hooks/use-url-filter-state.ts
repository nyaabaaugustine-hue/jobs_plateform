'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/**
 * Keeps a flat set of string filter values in sync with the query string.
 * Back/forward navigation updates the state through `searchParams`.
 */
export function useUrlFilterState<T extends Record<string, string>>(defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const read = useCallback(
    (params: URLSearchParams): T => {
      const next = { ...defaults };
      for (const key of Object.keys(defaults)) {
        const value = params.get(key);
        if (value !== null) next[key as keyof T] = value as T[keyof T];
      }
      return next;
    },
    [defaults],
  );

  const [values, setValues] = useState<T>(() =>
    read(new URLSearchParams(searchParams.toString())),
  );
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const lastUrl = useRef(searchParams.toString());

  useEffect(() => {
    const current = searchParams.toString();
    if (current === lastUrl.current) return;
    lastUrl.current = current;
    const synced = read(new URLSearchParams(current));
    valuesRef.current = synced;
    setValues(synced);
  }, [searchParams, read]);

  const update = useCallback(
    (patch: Partial<T>) => {
      const next = { ...valuesRef.current, ...patch };
      valuesRef.current = next;
      setValues(next);

      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(next)) {
        if (value && value !== defaults[key]) params.set(key, String(value));
      }
      const query = params.toString();
      // Guard: avoid duplicate router.replace when searchParams unchanged
      if (query !== lastUrl.current) {
        lastUrl.current = query;
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      }
    },
    [defaults, pathname, router],
  );

  const reset = useCallback(() => {
    const patch = Object.fromEntries(
      Object.keys(defaults).map((key) => [key, defaults[key]]),
    ) as Partial<T>;
    update(patch);
  }, [defaults, update]);

  return { values, update, reset };
}
