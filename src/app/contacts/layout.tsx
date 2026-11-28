import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Get in touch with the Chapel Hill team - we would love to hear from you.',
};

export default function ContactsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
