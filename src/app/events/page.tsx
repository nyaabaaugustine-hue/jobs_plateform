import type { Metadata } from 'next';
import EventsShowcase from '@/components/events-showcase';
import { upcomingEvents, pastEvents } from '@/lib/events';

export const metadata: Metadata = {
  title: 'Events & Meetups | Chapel Hill',
  description:
    'Upcoming hiring fairs, workshops and community meetups, plus recaps of past Chapel Hill events.',
};

export default function EventsPage() {
  return (
    <main id="main-content" className="flex-1 bg-background">
      <EventsShowcase
        upcoming={upcomingEvents}
        past={pastEvents}
        heading="Events & meetups"
        subtitle="Learn, meet hiring teams and grow your network — online and across Ghana."
      />
    </main>
  );
}
