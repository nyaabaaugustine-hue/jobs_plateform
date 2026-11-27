import type { ReactNode } from 'react';

/** Inline, announced error message tied to a field via `aria-describedby`. */
export function FormError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-sm font-medium text-destructive">
      {children}
    </p>
  );
}
