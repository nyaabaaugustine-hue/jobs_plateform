'use client';

import dynamic from 'next/dynamic';
import { ThemeProvider } from '@/components/theme-provider';
import { NeonAuthProvider } from '@/components/neon-auth-provider';
import { LoadingProvider } from '@/context/loading-provider';
import { LoadingManager } from '@/components/global-loader/loading-manager';
import GlobalLoader from '@/components/global-loader';
import MainLayoutWrapper from '@/components/shared/main-layout-wrapper';
import { Toaster } from '@/components/ui/toaster';
import React from 'react';

// Resolved dynamic import to fix ChunkLoadError by ensuring stable chunk resolution
const DynamicWidgetsWrapper = dynamic(() => import('@/components/shared/dynamic-widgets-wrapper'), { 
  ssr: false,
  loading: () => null
});

export function Providers({
  children,
  nonce,
}: {
  children: React.ReactNode;
  /** CSP nonce from the root layout; next-themes stamps it on its
   *  anti-flash theme script so CSP does not block it. */
  nonce?: string;
}) {
    return (
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          themes={['light', 'dark', 'midnight']}
          enableSystem={false}
          disableTransitionOnChange
          nonce={process.env.NODE_ENV === 'production' ? nonce : undefined}
        >
          <NeonAuthProvider>
            <LoadingProvider>
              <LoadingManager />
              <GlobalLoader />
              <div className="flex flex-col min-h-screen">
                <MainLayoutWrapper>{children}</MainLayoutWrapper>
              </div>
              <Toaster />
              <DynamicWidgetsWrapper />
            </LoadingProvider>
          </NeonAuthProvider>
        </ThemeProvider>
    );
}
