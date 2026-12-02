import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import { headers } from 'next/headers';
import './globals.css';
import { Providers } from './providers';
import { SkipLink } from '@/components/shared/skip-link';
import { SITE_URL } from '@/lib/site';

const inter = Inter({ 
  subsets: ['latin'], 
  variable: '--font-inter', 
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  weight: ['300', '400', '500', '600', '700']
});

export const viewport: Viewport = {
  // Matches the light `--background` token so the mobile browser chrome
  // and the page start light together (no dark flash on first paint).
  themeColor: '#f5f8fc',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: 'Chapel Hill - Executive Job Discovery & Recruitment',
    template: '%s | Chapel Hill',
  },
  description: 'Discover elite career opportunities and top-tier talent. Chapel Hill connects world-class developers with the most innovative companies in the ecosystem.',
  keywords: ['Jobs', 'Recruitment', 'Career', 'Ghana Tech', 'Software Engineering', 'Executive Search'],
  authors: [{ name: 'Chapel Hill Managers' }],
  metadataBase: new URL(SITE_URL),
  // Social cards: one 1200x630 image, served from this origin so scrapers can
  // always fetch it, and repeated on both OG and Twitter tags.
  openGraph: {
    type: 'website',
    locale: 'en_GH',
    url: SITE_URL,
    siteName: 'Chapel Hill',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'Chapel Hill - Managers & Consulting',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Chapel Hill - Find Your Next Job, Faster.',
    description: 'The easiest way to find your next role with verified employers and tailored job recommendations.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Chapel Hill - Managers & Consulting',
      },
    ],
  },
  icons: {
    icon: '/favicon-32x32.png',
    shortcut: '/favicon-512x512.png',
    apple: '/favicon-512x512.png',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Per-request CSP nonce set by `src/middleware.ts`. Stamping it on <html>
  // makes Next.js add it to every script it renders (see src/lib/csp.ts).
  // Reading `headers()` opts every route into dynamic rendering.
  // Next 15: `headers()` returns a Promise.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className={`${inter.variable} ${spaceGrotesk.variable} font-body antialiased`}>
        <SkipLink />
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
