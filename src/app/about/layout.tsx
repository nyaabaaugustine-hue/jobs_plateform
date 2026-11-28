import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About us',
  description: 'Who Chapel Hill is, how we recruit, and the team behind the platform.',
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
