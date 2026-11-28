import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Opportunities',
  description: 'Volunteer and attachment opportunities for students to gain hands-on experience.',
};

export default function OpportunitiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
