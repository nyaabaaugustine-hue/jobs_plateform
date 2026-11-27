'use client';

import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type BulkAction = {
  label: string;
  onClick: () => void;
  variant?: 'default' | 'outline' | 'destructive';
  disabled?: boolean;
};

/** Appears when rows are selected; keeps the count and available actions visible. */
export function BulkSelectionBar({
  selectedCount,
  actions,
  onClear,
}: {
  selectedCount: number;
  actions: BulkAction[];
  onClear: () => void;
}) {
  if (selectedCount === 0) return null;

  return (
    <div
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3"
      aria-live="polite"
    >
      <p className="text-sm font-semibold text-foreground">
        {selectedCount} selected
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((action) => (
          <Button
            key={action.label}
            type="button"
            size="sm"
            variant={action.variant ?? 'outline'}
            onClick={action.onClick}
            disabled={action.disabled}
          >
            {action.label}
          </Button>
        ))}
        <Button type="button" size="sm" variant="ghost" onClick={onClear} aria-label="Clear selection">
          <X className="mr-1 h-4 w-4" aria-hidden="true" /> Clear
        </Button>
      </div>
    </div>
  );
}
