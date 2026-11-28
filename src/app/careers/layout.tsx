import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Careers',
  description: 'Join the team building the future of professional networking and job discovery.',
};

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
