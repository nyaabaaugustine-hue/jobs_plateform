'use client';

import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

/** Localised failure state so one broken widget does not blank a dashboard. */
export function WidgetError({
  title = 'This widget could not load',
  description = 'Your other dashboards are still available. Try again or reload the page.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="border-destructive/30 bg-destructive/5" role="alert">
      <CardContent className="flex flex-col items-start gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">{title}</p>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry} className="min-h-11 shrink-0">
            <RotateCw className="mr-2 h-4 w-4" aria-hidden="true" /> Retry
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
