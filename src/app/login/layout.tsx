import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Access your dashboard, saved jobs and applications.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
