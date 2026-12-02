import { cn } from '@/lib/utils';

/**
 * Shared page header for every signed-in dashboard (job seeker, employer and
 * admin).
 *
 * Keeps each surface visually consistent with the reference dashboard: one
 * compact title block, an optional description, and optional actions that wrap
 * underneath on narrow screens instead of squeezing the heading.
 */
export function DashboardPageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
