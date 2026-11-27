'use client';

import { useEffect, useMemo, useState } from 'react';

export type SortDirection = 'asc' | 'desc';
export type SortValue = string | number | null | undefined;
export type SortAccessors<T> = Record<string, (row: T) => SortValue>;

type UseDataTableOptions<T> = {
  /** Already-filtered rows supplied by the page. */
  rows: T[];
  /** Module-level map of column key to the value used when sorting. */
  sortAccessors: SortAccessors<T>;
  defaultSortKey?: string;
  defaultSortDirection?: SortDirection;
  initialPageSize?: number;
  /** Changing this value (e.g. serialized filters) returns to the first page. */
  resetKey?: string;
};

/**
 * Shared sorting, pagination and column-visibility state for dashboard tables
 * and card lists.
 */
export function useDataTable<T>({
  rows,
  sortAccessors,
  defaultSortKey,
  defaultSortDirection = 'asc',
  initialPageSize = 10,
  resetKey,
}: UseDataTableOptions<T>) {
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey ?? null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(defaultSortDirection);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const setSort = (key: string, direction: SortDirection) => {
    setSortKey(key);
    setSortDirection(direction);
    setPage(1);
  };

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
    setPage(1);
  };

  const sortedRows = useMemo(() => {
    if (!sortKey || !sortAccessors[sortKey]) return rows;

    const getValue = sortAccessors[sortKey];
    const multiplier = sortDirection === 'asc' ? 1 : -1;

    return [...rows].sort((a, b) => {
      const first = getValue(a);
      const second = getValue(b);
      if (first == null && second == null) return 0;
      if (first == null) return 1;
      if (second == null) return -1;

      const comparison =
        typeof first === 'number' && typeof second === 'number'
          ? first - second
          : String(first).localeCompare(String(second), undefined, {
              numeric: true,
              sensitivity: 'base',
            });
      return comparison * multiplier;
    });
  }, [rows, sortKey, sortDirection, sortAccessors]);

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const startIndex = (currentPage - 1) * pageSize;
  const pageRows = sortedRows.slice(startIndex, startIndex + pageSize);

  const isColumnVisible = (key: string) => columnVisibility[key] !== false;
  const toggleColumn = (key: string) => {
    setColumnVisibility((current) => ({
      ...current,
      [key]: current[key] !== false ? false : true,
    }));
  };

  return {
    sortedRows,
    pageRows,
    page: currentPage,
    pageCount,
    pageSize,
    total: sortedRows.length,
    rangeStart: sortedRows.length === 0 ? 0 : startIndex + 1,
    rangeEnd: Math.min(startIndex + pageSize, sortedRows.length),
    sortKey,
    sortDirection,
    toggleSort,
    setSort,
    setPage,
    setPageSize,
    isColumnVisible,
    toggleColumn,
  };
}
