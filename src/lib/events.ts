/**
 * Editorial event content for the community showcase.
 *
 * Kept in one typed module so it can later be backed by an events table/API
 * without changing the UI. Dates are ISO strings in UTC to avoid hydration
 * drift between the server and the browser.
 */
export type EventItem = {
  id: string;
  title: string;
  description: string;
  /** ISO 8601 date-time in UTC. */
  date: string;
  location: string;
  format: 'In-person' | 'Online' | 'Hybrid';
  category: 'Hiring' | 'Workshop' | 'Networking' | 'Community';
  image: string;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  highlight: string;
};

const photo = {
  applicants:
    'https://res.cloudinary.com/z43ds8bn/image/upload/v1795938390/hands-young-african-american-male-applicant-passing-documents-passport_236854-55700.jpg',
  meeting:
    'https://res.cloudinary.com/z43ds8bn/image/upload/v1795847346/colleagues-virtual-meeting-laptop_482257-76502.jpg',
  architect:
    'https://res.cloudinary.com/z43ds8bn/image/upload/v1795847346/architect-using-transparent-tablet-smart-construction-technology_53876-105048.jpg',
  businesswoman:
    'https://res.cloudinary.com/z43ds8bn/image/upload/v1795938456/close-up-young-african-businesswoman-holding-clipboard-using-mobile-phone_23-2148190664.jpg',
  team: 'https://res.cloudinary.com/z43ds8bn/image/upload/v1795938457/diverse-people-working-office_53876-30720.jpg',
};

export const upcomingEvents: EventItem[] = [
  {
    id: 'tech-talent-hangout',
    title: 'Tech Talent Hangout — Accra',
    description:
      'Meet the engineers, designers and product leads behind Ghana’s fastest-growing teams. Bring your questions and your portfolio.',
    date: '2026-12-12T14:00:00Z',
    location: 'Accra, Ghana',
    format: 'In-person',
    category: 'Networking',
    image: photo.meeting,
    imageAlt: 'Colleagues collaborating around a laptop',
    ctaLabel: 'Save your seat',
    ctaHref: '/register',
    highlight: 'Open to all experience levels',
  },
  {
    id: 'cv-interview-masterclass',
    title: 'CV & Interview Masterclass',
    description:
      'A practical, live session on writing a CV that gets shortlisted and answering interview questions with confidence.',
    date: '2026-12-18T10:00:00Z',
    location: 'Online',
    format: 'Online',
    category: 'Workshop',
    image: photo.businesswoman,
    imageAlt: 'Professional reviewing documents on a phone',
    ctaLabel: 'Register free',
    ctaHref: '/register',
    highlight: 'Templates and checklist included',
  },
  {
    id: 'hiring-fair-q1',
    title: 'Hiring Fair: Q1 2027',
    description:
      'Verified employers meet candidates ready for their next move. Roles across technology, finance, operations and design.',
    date: '2027-01-15T09:00:00Z',
    location: 'Kumasi, Ghana',
    format: 'Hybrid',
    category: 'Hiring',
    image: photo.applicants,
    imageAlt: 'Applicant handing over documents',
    ctaLabel: 'Browse roles',
    ctaHref: '/jobs',
    highlight: 'Interview slots on the day',
  },
];

export const pastEvents: EventItem[] = [
  {
    id: 'ghana-dev-summit-2026',
    title: 'Ghana Dev Summit 2026',
    description:
      'A day of talks on building products for African markets, from payments and logistics to public infrastructure.',
    date: '2026-10-24T09:00:00Z',
    location: 'Accra, Ghana',
    format: 'In-person',
    category: 'Community',
    image: photo.team,
    imageAlt: 'Diverse team working together in an office',
    ctaLabel: 'See the highlights',
    ctaHref: '/blog',
    highlight: '12 speakers · 3 tracks',
  },
  {
    id: 'remote-work-bootcamp',
    title: 'Remote Work Bootcamp',
    description:
      'How to find legitimate remote roles, set up a productive workspace and communicate across distributed teams.',
    date: '2026-09-08T13:00:00Z',
    location: 'Online',
    format: 'Online',
    category: 'Workshop',
    image: photo.architect,
    imageAlt: 'Professional using a tablet on a worksite',
    ctaLabel: 'Read the recap',
    ctaHref: '/blog',
    highlight: 'Recording available',
  },
  {
    id: 'employer-branding-workshop',
    title: 'Employer Branding Workshop',
    description:
      'Hiring teams learned how to write job posts candidates trust, price roles transparently and shorten time to hire.',
    date: '2026-08-20T11:00:00Z',
    location: 'Tema, Ghana',
    format: 'In-person',
    category: 'Hiring',
    image: photo.meeting,
    imageAlt: 'Team in a virtual meeting',
    ctaLabel: 'Explore employer tools',
    ctaHref: '/employer',
    highlight: 'For hiring managers',
  },
];

export const allEvents = { upcoming: upcomingEvents, past: pastEvents };
