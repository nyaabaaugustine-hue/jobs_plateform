'use client';

import Header from '@/components/shared/header';
import Footer from '@/components/shared/footer';
import LiveActivityBar from '@/components/shared/live-activity-bar';
import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';

export default function MainLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Start each route at the top (Next.js restores scroll on back navigation).
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  const isDashboardPage =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/employer') ||
    pathname === '/hilladmin';

  return (
    <>
      {/* Rendered on the server: no `mounted` gate and no header/activity-bar CLS. */}
      <div className={isDashboardPage ? 'hidden' : 'sticky top-0 z-50'}>
        <Header />
        <LiveActivityBar />
      </div>

      {/* Fade-in only: no AnimatePresence `wait` exit, which added perceived latency. */}
      <motion.div
        key={pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="flex-1 flex flex-col"
      >
        {children}
      </motion.div>

      <div className={isDashboardPage ? 'hidden' : 'block'}>
        <Footer />
      </div>
    </>
  );
}
