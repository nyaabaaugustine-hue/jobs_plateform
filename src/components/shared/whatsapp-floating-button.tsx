'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Replace with the official Chapel Hill WhatsApp channel invite link.
const WHATSAPP_URL = 'https://chat.whatsapp.com/';
const WHATSAPP_ICON =
  'https://res.cloudinary.com/z43ds8bn/image/upload/v1795894259/images-removebg-preview.png';
// Supplied "Join Jobs Channel" artwork: horizontal pill with a genuine
// transparent PNG alpha channel. Used as-is — no cropping, tinting or masking.
const CHANNEL_BADGE = '/join-jobs-channel.png';
const NOTICE_DURATION = 3200;

type Phase = 'idle' | 'notice' | 'opening';

export default function WhatsAppFloatingButton() {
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
      window.location.assign(WHATSAPP_URL);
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
    <div className="pointer-events-none fixed bottom-3 right-3 z-[95] flex flex-col items-end gap-2 sm:bottom-6 sm:right-6 sm:gap-3">
      <AnimatePresence>
        {phase !== 'idle' && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="pointer-events-auto w-[min(82vw,320px)] overflow-hidden rounded-2xl border border-border bg-card shadow-elev-3"
          >
            <div className="h-1 w-full bg-whatsapp" />
            <div className="relative p-5">
              <button
                type="button"
                onClick={cancel}
                aria-label="Dismiss and stay on Chapel Hill"
                className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <Image
                src={WHATSAPP_ICON}
                alt=""
                width={44}
                height={44}
                className="mb-3 h-11 w-11 rounded-full object-contain"
              />
              <h2 className="text-base font-semibold text-foreground">Joining on WhatsApp</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                You&apos;re leaving Chapel Hill to chat with our team on WhatsApp.
                Opening in a moment…
              </p>
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                <motion.div
                  className="h-full rounded-full bg-whatsapp"
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: 'linear', duration: 0.08 }}
                />
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  className="h-10 flex-1 rounded-xl bg-whatsapp text-sm font-semibold text-white hover:bg-[#14672F]"
                  onClick={() => window.location.assign(WHATSAPP_URL)}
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
        aria-label="Join Jobs Channel on WhatsApp"
        aria-haspopup="dialog"
        className="pointer-events-auto relative block cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
        whileHover={reduceMotion ? undefined : { y: -3, scale: 1.025 }}
        whileTap={reduceMotion ? undefined : { scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      >
        <Image
          src={CHANNEL_BADGE}
          alt="Join Jobs Channel"
          width={2100}
          height={749}
          priority
          className="h-auto w-[min(52vw,190px)] object-contain drop-shadow-[0_10px_26px_rgba(0,0,0,0.32)] sm:w-[240px]"
        />
      </motion.button>
    </div>
  );
}
