import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Build a profile, save roles and apply to verified employers in minutes.',
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
