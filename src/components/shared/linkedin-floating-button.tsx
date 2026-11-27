'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Linkedin, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Replace with the official Chapel Hill company page when the URL is confirmed.
const LINKEDIN_URL = 'https://www.linkedin.com/';
const NOTICE_DURATION = 3200;

type Phase = 'idle' | 'notice' | 'opening';

export default function LinkedInFloatingButton() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);

  const isDashboard =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/employer') ||
    pathname === '/hilladmin';

  useEffect(() => {
    if (phase !== 'notice') return;

    const started = Date.now();
    const ticker = window.setInterval(() => {
      setProgress(Math.min(100, ((Date.now() - started) / NOTICE_DURATION) * 100));
    }, 80);
    const redirect = window.setTimeout(() => {
      setPhase('opening');
      window.location.assign(LINKEDIN_URL);
    }, NOTICE_DURATION);

    return () => {
      window.clearInterval(ticker);
      window.clearTimeout(redirect);
    };
  }, [phase]);

  if (isDashboard) return null;

  const open = () => {
    setProgress(0);
    setPhase('notice');
  };
  const cancel = () => setPhase('idle');

  return (
    <div className="pointer-events-none fixed bottom-24 right-6 z-[95] flex flex-col items-end gap-3">
      <AnimatePresence>
        {phase !== 'idle' && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="pointer-events-auto w-[min(82vw,320px)] overflow-hidden rounded-2xl border border-border bg-card/95 shadow-elev-3 backdrop-blur-xl"
          >
            <div className="h-1 w-full bg-gradient-to-r from-linkedin via-primary to-gold" />
            <div className="relative p-5">
              <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-linkedin/10 blur-2xl" aria-hidden="true" />
              <button
                type="button"
                onClick={cancel}
                aria-label="Dismiss and stay on Chapel Hill"
                className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-linkedin/10 text-linkedin">
                <Linkedin className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-foreground">Connecting on LinkedIn</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                You&apos;re leaving Chapel Hill to grow your professional network on LinkedIn.
                Opening in a moment…
              </p>
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-linkedin to-primary"
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: 'linear', duration: 0.08 }}
                />
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  className="h-10 flex-1 rounded-xl bg-linkedin text-sm font-semibold text-white hover:bg-linkedin/90"
                  onClick={() => window.location.assign(LINKEDIN_URL)}
                >
                  Open now <ArrowUpRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                </Button>
                <Button type="button" variant="outline" className="h-10 rounded-xl px-4 text-sm" onClick={cancel}>
                  Stay here
                </Button>
              </div>
              {phase === 'opening' && (
                <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Redirecting…
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={open}
        aria-label="Connect with Chapel Hill on LinkedIn"
        aria-haspopup="dialog"
        className="pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full bg-linkedin text-white shadow-elev-3 transition-colors hover:bg-linkedin/90"
        whileHover={reduceMotion ? undefined : { scale: 1.08, y: -2 }}
        whileTap={reduceMotion ? undefined : { scale: 0.94 }}
      >
        {!reduceMotion && (
          <motion.span
            className="absolute -inset-1 rounded-full bg-gradient-to-tr from-linkedin/0 via-gold/70 to-primary/70 blur-[2px]"
            animate={{ rotate: 360 }}
            transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
            aria-hidden="true"
          />
        )}
        <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-linkedin">
          <Linkedin className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" aria-hidden="true" />
      </motion.button>
    </div>
  );
}
