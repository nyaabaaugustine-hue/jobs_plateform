'use client';

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TableHead } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { SortDirection } from '@/hooks/use-data-table';

type SortableHeadProps = {
  label: string;
  columnKey: string;
  sortKey: string | null;
  sortDirection: SortDirection;
  onSort: (key: string) => void;
  className?: string;
};

/** Table header cell with an accessible per-column sort toggle. */
export function SortableHead({
  label,
  columnKey,
  sortKey,
  sortDirection,
  onSort,
  className,
}: SortableHeadProps) {
  const isActive = sortKey === columnKey;
  const Icon = !isActive ? ArrowUpDown : sortDirection === 'asc' ? ArrowUp : ArrowDown;

  return (
    <TableHead
      scope="col"
      aria-sort={isActive ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={className}
    >
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        aria-label={`Sort by ${label}`}
        className={cn(
          'flex w-full items-center gap-1.5 rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          className?.includes('text-center') && 'justify-center',
          className?.includes('text-right') && 'justify-end',
          isActive && 'text-foreground',
        )}
      >
        {label}
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
    </TableHead>
  );
}

type ColumnVisibilityMenuProps = {
  columns: Array<{ key: string; label: string; required?: boolean }>;
  isColumnVisible: (key: string) => boolean;
  onToggle: (key: string) => void;
};

/** Dropdown for toggling optional table columns. */
export function ColumnVisibilityMenu({
  columns,
  isColumnVisible,
  onToggle,
}: ColumnVisibilityMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="shrink-0">
          <Columns3 className="mr-2 h-4 w-4" /> Columns
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.key}
            checked={column.required ? true : isColumnVisible(column.key)}
            disabled={column.required}
            onCheckedChange={() => {
              if (!column.required) onToggle(column.key);
            }}
            onSelect={(event) => event.preventDefault()}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type ExportCsvButtonProps = {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
};

export function ExportCsvButton({
  onClick,
  disabled,
  label = 'Export CSV',
}: ExportCsvButtonProps) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={disabled} className="shrink-0">
      <Download className="mr-2 h-4 w-4" /> {label}
    </Button>
  );
}

type SortSelectProps = {
  options: Array<{ key: string; label: string }>;
  sortKey: string | null;
  sortDirection: SortDirection;
  onSortChange: (key: string, direction: SortDirection) => void;
};

/** Sort control for card lists, where per-column headers are unavailable. */
export function SortSelect({ options, sortKey, sortDirection, onSortChange }: SortSelectProps) {
  const value = `${sortKey ?? options[0]?.key ?? ''}:${sortDirection}`;

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const [key, direction] = next.split(':');
        if (key) onSortChange(key, direction as SortDirection);
      }}
    >
      <SelectTrigger className="w-full sm:w-[190px]" aria-label="Sort results">
        <SelectValue placeholder="Sort by" />
      </SelectTrigger>
      <SelectContent>
        {options.flatMap((option) => [
          <SelectItem key={`${option.key}:asc`} value={`${option.key}:asc`}>
            {option.label} (ascending)
          </SelectItem>,
          <SelectItem key={`${option.key}:desc`} value={`${option.key}:desc`}>
            {option.label} (descending)
          </SelectItem>,
        ])}
      </SelectContent>
    </Select>
  );
}

type TablePaginationProps = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  rangeStart: number;
  rangeEnd: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  itemLabel?: string;
};

/** Consistent pagination footer with page size control and result range. */
export function TablePagination({
  page,
  pageCount,
  pageSize,
  total,
  rangeStart,
  rangeEnd,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'Rows',
}: TablePaginationProps) {
  return (
    <div className="flex flex-col gap-4 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Showing <span className="font-medium text-foreground">{rangeStart}</span>–
        <span className="font-medium text-foreground">{rangeEnd}</span> of{' '}
        <span className="font-medium text-foreground">{total}</span> results
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">{itemLabel} per page</span>
        <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
          <SelectTrigger className="h-8 w-[70px]" aria-label={`${itemLabel} per page`}>
            <span className="sr-only">Items per page</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[10, 20, 50].map((size) => (
              <SelectItem key={size} value={String(size)}>{size}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          Page {page} of {pageCount}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
