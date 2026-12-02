import EmptyState from './empty-state';

/**
 * Shared empty state for filtered lists. Thin wrapper over `EmptyState` so
 * every empty surface in the app shares one visual language. Pass `onReset`
 * for filter reset, or `actionLabel` + `actionHref` to link to a creation flow.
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
    <EmptyState
      title={title ?? 'No results'}
      description={message}
      icon="search"
      actionLabel={actionLabel}
      actionHref={actionHref}
      onReset={onReset}
    />
  );
}
