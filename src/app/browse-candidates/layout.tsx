import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Browse candidates',
  description: 'Find vetted professionals for your team from the Chapel Hill talent community.',
};

export default function BrowseCandidatesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
