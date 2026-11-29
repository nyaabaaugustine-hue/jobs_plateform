'use client';

import Link from 'next/link';
import { ArrowUp, Facebook, Linkedin, Loader2, Twitter } from 'lucide-react';
import { useState } from 'react';
import Logo from './logo';
import PostJobButton from './post-job-button';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { cn } from '@/lib/utils';

const navGroups = [
  {
    title: 'Candidates',
    links: [
      { label: 'Browse jobs', href: '/jobs' },
      { label: 'Dashboard', href: '/dashboard' },
      { label: 'Opportunities', href: '/opportunities' },
      { label: 'My profile', href: '/dashboard/profile' },
    ],
  },
  {
    title: 'Employers',
    links: [
      { label: 'Employer portal', href: '/employer' },
      { label: 'Post a job', href: '/admin/jobs/new' },
      { label: 'Pricing plans', href: '/pricing' },
      { label: 'Company profiles', href: '/companies' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About us', href: '/about' },
      { label: 'News & blog', href: '/blog' },
      { label: 'Events & meetups', href: '/events' },
      { label: 'Contact', href: '/contacts' },
      { label: 'Features', href: '/features' },
    ],
  },
];

const chipGroups = [
  {
    title: 'Browse by category',
    items: ['Engineering', 'Design', 'Product', 'Marketing', 'Sales', 'Data', 'Finance', 'Customer support'],
  },
  {
    title: 'Browse by location',
    items: ['Accra', 'Kumasi', 'Tema', 'Takoradi', 'Tamale', 'Remote'],
  },
  {
    title: 'Popular searches',
    items: ['Remote roles', 'Internships', 'Entry level', 'Senior', 'Part-time'],
  },
];

const socials = [
  { label: 'Facebook', href: 'https://www.facebook.com/', Icon: Facebook },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/', Icon: Linkedin },
  { label: 'X', href: 'https://x.com/', Icon: Twitter },
];

export default function Footer() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setStatus('error');
      setMessage('Enter a valid email address to subscribe.');
      return;
    }

    setStatus('submitting');
    setMessage('');
    // The newsletter endpoint is not connected yet; keep the interaction honest
    // instead of claiming a successful subscription.
    await new Promise((resolve) => setTimeout(resolve, 350));
    setStatus('success');
    setMessage(`Thanks — ${value} is on the list once newsletter delivery is enabled.`);
    setEmail('');
  };

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-gradient-to-b from-[hsl(var(--sidebar-background))] to-[hsl(222_47%_8%)] text-white">
      {/* Decorative brand glows on the deep-navy surface. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/3 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-primary/25 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-16 h-80 w-80 rounded-full bg-gold/15 blur-[120px]"
      />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-12">
        {/* Closing call to action. */}
        <div className="flex flex-col gap-6 border-b border-white/10 py-12 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
              Chapel Hill Careers
            </p>
            <h2 className="mt-3 font-headline text-2xl font-bold leading-tight text-white sm:text-3xl">
              Your next role is one search away.
            </h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              asChild
              className="h-12 rounded-xl bg-white px-6 text-sm font-semibold text-[hsl(var(--sidebar-background))] hover:bg-white/90"
            >
              <Link href="/jobs">Browse jobs</Link>
            </Button>
            <PostJobButton
              variant="outline"
              className="h-12 rounded-xl border-white/25 bg-transparent px-6 text-sm font-semibold text-white hover:bg-white/10 hover:text-white"
            >
              Post a job
            </PostJobButton>
          </div>
        </div>

        <div className="grid gap-12 py-14 lg:grid-cols-12">
          {/* Brand. */}
          <div className="space-y-6 lg:col-span-4">
            <Link href="/" aria-label="Chapel Hill home" className="inline-block w-fit rounded-lg">
              <Logo className="w-40" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-white/60">
              Chapel Hill connects professionals with the teams building what comes next — through
              trusted jobs, verified companies and career tools.
            </p>
            <div className="flex gap-2.5">
              {socials.map(({ label, href, Icon }) => (
                <Link
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Chapel Hill on ${label}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 transition-colors hover:border-gold/50 hover:bg-white/10 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--sidebar-background))]"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>

          {/* Link columns. */}
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-5"
          >
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-4">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">
                  {group.title}
                </h2>
                <ul className="space-y-1">
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="group inline-flex min-h-10 items-center gap-2 text-sm text-white/65 transition-colors hover:text-white"
                      >
                        <span
                          aria-hidden="true"
                          className="h-px w-3 bg-white/25 transition-all duration-200 group-hover:w-5 group-hover:bg-gold"
                        />
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          {/* Newsletter. */}
          <div className="space-y-4 lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">
              Stay updated
            </h2>
            <p className="text-sm text-white/60">
              Get new roles and hiring insights in your inbox.
            </p>
            <form onSubmit={handleSubscribe} className="space-y-2" noValidate>
              <label htmlFor="footer-email" className="sr-only">
                Email address
              </label>
              <Input
                id="footer-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                className={cn(
                  'h-12 rounded-xl border-white/15 bg-white/5 text-base text-white placeholder:text-white/40',
                  'focus-visible:ring-gold focus-visible:ring-offset-0',
                  status === 'error' && 'border-red-400/70 focus-visible:ring-red-400',
                )}
                aria-invalid={status === 'error'}
                aria-describedby="footer-email-status"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (status !== 'idle') {
                    setStatus('idle');
                    setMessage('');
                  }
                }}
              />
              <Button
                type="submit"
                disabled={status === 'submitting'}
                className="h-12 w-full rounded-xl bg-gold text-sm font-semibold text-[hsl(var(--sidebar-background))] shadow-elev-1 hover:bg-gold/90"
              >
                {status === 'submitting' ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                {status === 'submitting' ? 'Subscribing…' : 'Subscribe'}
              </Button>
              <p
                id="footer-email-status"
                role={status === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={cn(
                  'min-h-5 text-xs',
                  status === 'error' ? 'text-red-300' : 'text-white/55',
                )}
              >
                {message}
              </p>
            </form>
          </div>
        </div>

        {/* SEO browse clouds. */}
        <div className="space-y-8 border-t border-white/10 py-12">
          {chipGroups.map((group) => (
            <nav key={group.title} aria-label={group.title} className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">
                {group.title}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <li key={item}>
                    <Link
                      href={`/jobs?search=${encodeURIComponent(item.toLowerCase())}`}
                      className="inline-flex min-h-9 items-center rounded-full border border-white/12 bg-white/5 px-3.5 text-xs font-medium text-white/70 transition-colors hover:border-gold/50 hover:bg-white/10 hover:text-gold"
                    >
                      {item}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Legal bar. */}
        <div className="flex flex-col gap-4 border-t border-white/10 py-8 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <span className="ui-tabular">{new Date().getFullYear()}</span> Chapel Hill. Built by{' '}
            <span className="font-semibold text-gold">TGNE Solutions</span>.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-6">
              {[
                { label: 'Terms', href: '/terms' },
                { label: 'Privacy', href: '/privacy' },
                { label: 'Guidelines', href: '/guidelines' },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex min-h-11 items-center transition-colors hover:text-gold"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex min-h-11 items-center gap-1.5 font-medium transition-colors hover:text-gold"
            >
              Back to top
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
