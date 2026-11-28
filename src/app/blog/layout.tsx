import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Insights on engineering, innovation and career growth for modern professionals.',
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
