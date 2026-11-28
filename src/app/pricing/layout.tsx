import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Plans for hiring teams and candidates - find the right fit for your needs.',
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
