'use client';

import { RotateCcw, X } from 'lucide-react';

export type FilterChip = {
  label: string;
  onRemove: () => void;
};

/** Removable summary of the filters currently applied to a list. */
export function FilterChips({
  chips,
  onReset,
}: {
  chips: FilterChip[];
  onReset: () => void;
}) {
  if (chips.length === 0) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
      <span className="text-xs font-medium text-muted-foreground">Active:</span>
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={chip.onRemove}
          aria-label={`Remove filter: ${chip.label}`}
          className="inline-flex min-h-11 items-center gap-1 rounded-[6%] border border-border bg-secondary px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {chip.label}
          <X className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={onReset}
        className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset all
      </button>
    </div>
  );
}
