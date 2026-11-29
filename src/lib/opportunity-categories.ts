import { GraduationCap, Handshake, Lightbulb } from 'lucide-react';

/**
 * Editorial category cards shown on /opportunities and the homepage.
 *
 * This is site copy, not demo data. It lives outside `lib/data.ts` so that the
 * listings themselves can come from Postgres while the presentation config
 * stays typed and colocated with the icons it renders.
 */
export const OPPORTUNITY_CATEGORIES = [
  {
    icon: GraduationCap,
    title: 'Student Attachments',
    description: 'Gain real-world experience with leading companies in your field of study.',
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
    filterValue: 'internship',
  },
  {
    icon: Handshake,
    title: 'Volunteer Programs',
    description: 'Make an impact by contributing your skills to NGOs and community projects.',
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
    filterValue: 'volunteer',
  },
  {
    icon: Lightbulb,
    title: 'Innovation Challenges',
    description: 'Participate in student-focused innovation challenges and hackathons.',
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
    filterValue: 'all',
  },
] as const;

export type OpportunityFilter = 'all' | 'internship' | 'volunteer';
