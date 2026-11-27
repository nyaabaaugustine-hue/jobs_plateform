'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Shared route-group error state with a retry action. */
export function RouteError({
  title = 'This page could not load',
  description = 'Something went wrong while loading this section. Your other dashboards are still available.',
  error,
  reset,
}: {
  title?: string;
  description?: string;
  error?: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (error) console.error('Route error:', error);
  }, [error]);

  return (
    <Card className="mx-auto max-w-2xl border-destructive/30" role="alert">
      <CardHeader>
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-6 w-6 shrink-0 text-destructive" aria-hidden="true" />
          <CardTitle className="text-2xl">{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button onClick={reset}>
          <RefreshCcw className="mr-2 h-4 w-4" /> Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/"><Home className="mr-2 h-4 w-4" /> Return home</Link>
        </Button>
        {error?.digest && (
          <p className="w-full font-mono text-xs text-muted-foreground">Error ID: {error.digest}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default RouteError;
