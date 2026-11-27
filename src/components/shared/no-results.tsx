import Link from 'next/link';
import { RotateCcw, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Shared empty state for filtered lists. Pass `onReset` for filter reset, or
 * `actionLabel` + `actionHref` to link to a creation flow.
 */
export function NoResults({
  title,
  message = 'No results match your filters.',
  onReset,
  actionLabel,
  actionHref,
}: {
  title?: string;
  message?: string;
  onReset?: () => void;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <SearchX className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
      {title && <p className="font-semibold text-foreground">{title}</p>}
      <p className="text-sm text-muted-foreground">{message}</p>
      {actionLabel && actionHref ? (
        <Button asChild variant="outline" size="sm">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      ) : onReset ? (
        <Button variant="outline" size="sm" onClick={onReset}>
          <RotateCcw className="mr-2 h-4 w-4" /> Reset filters
        </Button>
      ) : null}
    </div>
  );
}
