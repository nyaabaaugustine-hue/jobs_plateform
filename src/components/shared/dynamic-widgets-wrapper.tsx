'use client';

import { useEffect, useState } from 'react';
import AISupportWidget from '@/components/ai-support-widget';
import HiredNotification from '@/components/hired-notification';
import FloatingDock from './floating-dock';
import ScrollToTopButton from './scroll-to-top-button';
import AdSlider from './ad-slider';
import LinkedInFloatingButton from './linkedin-floating-button';
import WhatsAppFloatingButton from './whatsapp-floating-button';

type InteractionEvent = 'pointerdown' | 'keydown' | 'scroll' | 'touchstart';
const INTERACTIONS: InteractionEvent[] = ['pointerdown', 'keydown', 'scroll', 'touchstart'];

/**
 * Chat, ad and support widgets are non-critical: wait for the first real user
 * interaction (or a short idle fallback) before loading their code and data.
 * Every floating action shares one dock so none can cover another.
 */
export default function DynamicWidgetsWrapper() {
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (shouldLoad) return;

    const reveal = () => setShouldLoad(true);
    INTERACTIONS.forEach((event) =>
      window.addEventListener(event, reveal, { once: true, passive: true }),
    );
    const idleTimer = window.setTimeout(reveal, 3000);

    return () => {
      INTERACTIONS.forEach((event) => window.removeEventListener(event, reveal));
      window.clearTimeout(idleTimer);
    };
  }, [shouldLoad]);

  return (
    <>
      <FloatingDock>
        <WhatsAppFloatingButton />
        <LinkedInFloatingButton />
        {shouldLoad && <AISupportWidget />}
        <ScrollToTopButton />
      </FloatingDock>
      {shouldLoad && (
        <>
          <HiredNotification />
          <AdSlider />
        </>
      )}
    </>
  );
}
