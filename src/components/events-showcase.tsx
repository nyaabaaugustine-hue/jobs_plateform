'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  MapPin,
  UsersRound,
} from 'lucide-react';
import type { EventItem } from '@/lib/events';
import { cn } from '@/lib/utils';

const EVENTS_BACKGROUND =
  'https://res.cloudinary.com/z43ds8bn/image/upload/v1795938390/hands-young-african-american-male-applicant-passing-documents-passport_236854-55700.jpg';

type Tab = 'upcoming' | 'past';

type EventsShowcaseProps = {
  upcoming: EventItem[];
  past: EventItem[];
  heading?: string;
  subtitle?: string;
  /** Cards shown per tab; omit to show every event. */
  limit?: number;
  showViewAll?: boolean;
};

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthFormatter = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  timeZone: 'UTC',
});
const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
});

function EventCard({ event, past }: { event: EventItem; past: boolean }) {
  const date = new Date(event.date);
  const month = monthFormatter.format(date).toUpperCase();
  const day = date.getUTCDate();

  return (
    <article
      id={event.id}
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.05] shadow-[0_24px_70px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl transition duration-500 hover:-translate-y-1.5 hover:border-emerald-300/40 hover:bg-white/[0.09] focus-within:border-emerald-300/50"
    >
      <div className="relative h-48 overflow-hidden">
        <Image
          src={event.image}
          alt={event.imageAlt}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06141b] via-[#06141b]/10 to-transparent" />
        <div className="absolute left-5 top-5 flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-white text-[#06141b] shadow-xl">
          <span className="text-[10px] font-black uppercase tracking-widest">{month}</span>
          <span className="text-xl font-black leading-none">{day}</span>
        </div>
        <span className="absolute right-5 top-5 rounded-[6%] border border-white/25 bg-black/40 px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white backdrop-blur">
          {event.format}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-300">
          <span className={cn('h-1.5 w-1.5 rounded-full', past ? 'bg-white/50' : 'bg-emerald-300')} aria-hidden="true" />
          {event.category}
          {past && <span className="text-white/40">· Recap</span>}
        </div>
        <h3 className="mt-3 text-xl font-black leading-tight text-white">{event.title}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-white/65">{event.description}</p>

        <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs font-semibold text-white/70">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            {dateFormatter.format(date)}
          </div>
          <div className="flex items-center gap-2">
            <Clock3 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            {timeFormatter.format(date)} UTC
            <span className="mx-1 text-white/25" aria-hidden="true">·</span>
            <MapPin className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            {event.location}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wide text-white/45">
            {event.highlight}
          </span>
          <Link
            href={event.ctaHref}
            className="group/link inline-flex shrink-0 items-center gap-1.5 rounded-[6%] border border-white/20 bg-white/10 px-4 py-2 text-xs font-black text-white transition hover:bg-white hover:text-[#06141b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            {event.ctaLabel}
            <ArrowUpRight className="h-3.5 w-3.5 transition group-hover/link:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function EventsShowcase({
  upcoming,
  past,
  heading = 'Where careers happen.',
  subtitle = 'Workshops, hiring fairs and conversations with the people building Ghana’s next chapter.',
  limit,
  showViewAll = false,
}: EventsShowcaseProps) {
  const [tab, setTab] = useState<Tab>('upcoming');
  const reduceMotion = Boolean(useReducedMotion());
  const source = tab === 'upcoming' ? upcoming : past;
  const visible = typeof limit === 'number' ? source.slice(0, limit) : source;

  return (
    <section className="relative isolate overflow-hidden bg-[#06141b] py-20 sm:py-28">
      <Image
        src={EVENTS_BACKGROUND}
        alt=""
        fill
        sizes="100vw"
        className="object-cover object-center opacity-20"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#06141b]/75 via-[#06141b]/85 to-[#06141b]" />
      <div aria-hidden="true" className="absolute -left-32 top-10 h-96 w-96 rounded-full bg-emerald-400/15 blur-[130px]" />
      <div aria-hidden="true" className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-sky-400/10 blur-[130px]" />
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.1]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.5) 1px, transparent 0)',
          backgroundSize: '36px 36px',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-[6%] border border-emerald-300/30 bg-emerald-300/10 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.22em] text-emerald-200">
            <UsersRound className="h-3.5 w-3.5" aria-hidden="true" />
            Events & community
          </span>
          <h2 className="mt-5 font-headline text-4xl font-black leading-tight text-white sm:text-5xl lg:text-6xl">
            {heading}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base font-medium text-white/70 sm:text-lg">
            {subtitle}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Event categories"
          className="mx-auto mt-10 flex w-fit items-center gap-1 rounded-[6%] border border-white/15 bg-white/[0.07] p-1.5 backdrop-blur"
        >
          {(['upcoming', 'past'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              aria-controls="events-panel"
              onClick={() => setTab(value)}
              className={cn(
                'relative rounded-[6%] px-6 py-2.5 text-xs font-black uppercase tracking-widest transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 sm:text-sm',
                tab === value ? 'text-[#06141b]' : 'text-white/70 hover:text-white',
              )}
            >
              {tab === value && (
                <motion.span
                  layoutId="events-tab-pill"
                  className="absolute inset-0 rounded-[6%] bg-emerald-300 shadow-lg"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <span className="relative z-10">
                {value === 'upcoming' ? 'Upcoming' : 'Past events'}
                <span className="ml-2 opacity-60">
                  {value === 'upcoming' ? upcoming.length : past.length}
                </span>
              </span>
            </button>
          ))}
        </div>

        <div id="events-panel" role="tabpanel" aria-live="polite" className="mt-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: reduceMotion ? 0 : 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -12 }}
              transition={{ duration: reduceMotion ? 0 : 0.4, ease: 'easeOut' }}
              className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {visible.length === 0 ? (
                <p className="col-span-full rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-white/70">
                  {tab === 'upcoming'
                    ? 'No upcoming events are scheduled right now. Check back soon.'
                    : 'No past events to show yet.'}
                </p>
              ) : (
                visible.map((event, index) => (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : index * 0.08 }}
                  >
                    <EventCard event={event} past={tab === 'past'} />
                  </motion.div>
                ))
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {showViewAll && (
          <div className="mt-12 text-center">
            <Link
              href="/events"
              className="group inline-flex items-center gap-3 rounded-[6%] border border-white/25 bg-white/10 px-7 py-3 text-sm font-black text-white backdrop-blur transition hover:bg-white hover:text-[#06141b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              View all events
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
