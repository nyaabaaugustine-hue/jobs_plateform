'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const PARTNERS = [
  {
    name: 'Chapel Hill',
    src: 'https://res.cloudinary.com/z43ds8bn/image/upload/v1795975169/LOGO-e1595851503519.png',
  },
  {
    name: 'Olam',
    src: 'https://res.cloudinary.com/z43ds8bn/image/upload/v1795975492/olam.jpg',
  },
  {
    name: 'CAL',
    src: 'https://res.cloudinary.com/z43ds8bn/image/upload/v1795975492/cal.jpg',
  },
  {
    name: 'Nutri Foods',
    src: 'https://res.cloudinary.com/z43ds8bn/image/upload/v1795975492/nutri-foods.jpg',
  },
];

const AUTOPLAY_MS = 7_000;
const TRANSITION_MS = 700;

/**
 * Four-up partner carousel. The list is duplicated once so the strip can slide
 * one card at a time and reset invisibly at the end of the loop.
 */
export default function PartnerLogos() {
  const [position, setPosition] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = window.setInterval(() => {
      setAnimate(true);
      setPosition((current) => (current + 1) % (PARTNERS.length + 1));
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, reduceMotion]);

  useEffect(() => {
    if (position !== PARTNERS.length) return;
    const timer = window.setTimeout(() => {
      setAnimate(false);
      setPosition(0);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setAnimate(true));
      });
    }, TRANSITION_MS + 60);
    return () => window.clearTimeout(timer);
  }, [position]);

  const activeIndex = position % PARTNERS.length;

  return (
    <section
      aria-labelledby="partners-heading"
      className="border-t border-border/60 bg-secondary/30 py-16 md:py-20"
    >
      <div className="container mx-auto max-w-7xl px-6 lg:px-12">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
              Our partners
            </p>
            <h2
              id="partners-heading"
              className="mt-3 font-headline text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Trusted by leading organisations.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            We work with teams that share our commitment to better hiring, stronger careers and
            lasting impact.
          </p>
        </div>

        <div
          className="relative mt-10"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setPaused(false);
            }
          }}
        >
          <div
            role="region"
            className="overflow-hidden rounded-2xl border border-border/70 bg-card/70 p-2 shadow-sm"
            aria-roledescription="carousel"
            aria-label="Partner logos"
          >
            <div
              className="flex [--partner-step:50%] md:[--partner-step:25%]"
              style={{
                transform: `translateX(calc(-${position} * var(--partner-step)))`,
                transition:
                  animate && !reduceMotion
                    ? `transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
                    : 'none',
              }}
            >
              {[...PARTNERS, ...PARTNERS].map((partner, index) => (
                <div
                  key={`${partner.name}-${index}`}
                  className="w-1/2 shrink-0 px-2 md:w-1/4"
                  aria-hidden={index >= PARTNERS.length ? true : undefined}
                >
                  <div className="group flex h-28 items-center justify-center rounded-xl border border-border/60 bg-white px-5 py-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
                    <Image
                      src={partner.src}
                      alt={`${partner.name} logo`}
                      width={320}
                      height={140}
                      sizes="(max-width: 767px) 50vw, 25vw"
                      className="max-h-14 w-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-center gap-2">
            {PARTNERS.map((partner, index) => (
              <button
                key={partner.name}
                type="button"
                aria-label={`Show ${partner.name} logo`}
                aria-pressed={activeIndex === index}
                onClick={() => {
                  setAnimate(true);
                  setPosition(index);
                }}
                className={cn(
                  'h-2.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2',
                  activeIndex === index
                    ? 'w-7 bg-primary'
                    : 'w-2.5 bg-border hover:bg-primary/40',
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
