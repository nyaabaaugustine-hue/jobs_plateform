import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Features',
  description: 'A walkthrough of the tools Chapel Hill gives candidates and hiring teams.',
};

export default function FeaturesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
