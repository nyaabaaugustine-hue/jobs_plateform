import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Candidate profile',
  description: 'A candidate profile on Chapel Hill.',
  robots: { index: false, follow: false },
};

export default function CandidateProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
