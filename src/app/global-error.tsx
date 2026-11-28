'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

/** Last-resort error page: styles are inline because the root layout may be the failure. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#f5f8fc', color: '#1f2937' }}>
        <main
          id="main-content"
          style={{ maxWidth: 640, margin: '0 auto', padding: '64px 24px', textAlign: 'center' }}
        >
          <h1 style={{ fontSize: 28, marginBottom: 12 }}>Something went wrong</h1>
          <p style={{ color: '#4b5563', marginBottom: 32 }}>
            Chapel Hill could not start. Try again, or reload the page.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{ padding: '12px 24px', borderRadius: 12, border: 0, background: '#7f1d1d', color: '#fff', cursor: 'pointer' }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ marginTop: 24, fontSize: 12, color: '#6b7280' }}>Error ID: {error.digest}</p>
          )}
        </main>
      </body>
    </html>
  );
}
