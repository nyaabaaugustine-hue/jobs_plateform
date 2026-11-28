import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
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
    description: 'The easiest way to get your new job with AI-powered matching.',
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
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className={`${inter.variable} ${spaceGrotesk.variable} font-body antialiased`}>
        <SkipLink />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
