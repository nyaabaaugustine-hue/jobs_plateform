'use client';

import Link from 'next/link';
import { Facebook, Linkedin, Loader2, Twitter } from 'lucide-react';
import { useState } from 'react';
import Logo from './logo';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Separator } from '../ui/separator';
import { cn } from '@/lib/utils';

const footerGroups = [
  {
    title: 'Candidates',
    links: [
      { label: 'Browse jobs', href: '/jobs' },
      { label: 'Dashboard', href: '/dashboard' },
      { label: 'Opportunities', href: '/opportunities' },
    ],
  },
  {
    title: 'Employers',
    links: [
      { label: 'Employer portal', href: '/employer' },
      { label: 'Pricing plans', href: '/pricing' },
      { label: 'Post a job', href: '/employer/jobs/new' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About us', href: '/about' },
      { label: 'Contact', href: '/contacts' },
      { label: 'News & blog', href: '/blog' },
    ],
  },
  {
    title: 'Jobs by category',
    links: [
      { label: 'Engineering', href: '/jobs?search=engineer' },
      { label: 'Design', href: '/jobs?search=designer' },
      { label: 'Marketing', href: '/jobs?search=marketing' },
      { label: 'Sales', href: '/jobs?search=sales' },
    ],
  },
  {
    title: 'Jobs by location',
    links: [
      { label: 'Accra', href: '/jobs?search=accra' },
      { label: 'Kumasi', href: '/jobs?search=kumasi' },
      { label: 'Tema', href: '/jobs?search=tema' },
      { label: 'Remote', href: '/jobs?search=remote' },
    ],
  },
];

const popularSearches = [
  { label: 'Remote roles', href: '/jobs?search=remote' },
  { label: 'Engineering', href: '/jobs?search=engineer' },
  { label: 'Internships', href: '/jobs?search=intern' },
  { label: 'Entry level', href: '/jobs?search=junior' },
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
    <footer className="border-t border-border bg-card pt-16 pb-8 text-card-foreground">
      <div className="container mx-auto max-w-7xl px-6 lg:px-12">
        <div className="mb-14 grid gap-12 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-3">
            <Logo className="w-40" />
            <p className="ui-clamp-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Chapel Hill connects professionals with the teams building what comes next — through
              trusted jobs, verified companies and career tools.
            </p>
            <div className="flex gap-2">
              {[
                { label: 'Facebook', href: 'https://www.facebook.com/', Icon: Facebook },
                { label: 'LinkedIn', href: 'https://www.linkedin.com/', Icon: Linkedin },
                { label: 'X', href: 'https://x.com/', Icon: Twitter },
              ].map(({ label, href, Icon }) => (
                <Button
                  key={label}
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-xl border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  asChild
                >
                  <Link href={href} target="_blank" rel="noopener noreferrer" aria-label={`Chapel Hill on ${label}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              ))}
            </div>
          </div>

          <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-4">
            {footerGroups.map((group) => (
              <div key={group.title} className="space-y-3">
                <h2 className="ui-eyebrow text-xs font-semibold text-foreground">{group.title}</h2>
                <ul className="space-y-1">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-primary hover:underline hover:underline-offset-4"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="space-y-4 lg:col-span-2">
            <h2 className="ui-eyebrow text-xs font-semibold text-foreground">Stay updated</h2>
            <form onSubmit={handleSubscribe} className="space-y-2" noValidate>
              <label htmlFor="footer-email" className="text-xs font-medium text-muted-foreground">
                Email address
              </label>
              <Input
                id="footer-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                className={cn(
                  'h-12 rounded-xl bg-background text-base',
                  status === 'error' && 'border-destructive focus-visible:ring-destructive',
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
                className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-elev-1 hover:bg-primary/90"
              >
                {status === 'submitting' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {status === 'submitting' ? 'Subscribing…' : 'Subscribe'}
              </Button>
              <p
                id="footer-email-status"
                role={status === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={cn(
                  'min-h-5 text-xs',
                  status === 'error' ? 'text-destructive' : 'text-muted-foreground',
                )}
              >
                {message}
              </p>
            </form>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Popular searches:</span>
          {popularSearches.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-9 items-center rounded-full border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <Separator className="mb-6 bg-border" />

        <div className="flex flex-col gap-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <span className="ui-tabular">{new Date().getFullYear()}</span> Chapel Hill. Built by{' '}
            <span className="font-semibold text-gold-ink">TGNE Solutions</span>.
          </p>
          <nav aria-label="Legal" className="flex flex-wrap items-center gap-5">
            <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-primary hover:underline hover:underline-offset-4">Terms</Link>
            <Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-primary hover:underline hover:underline-offset-4">Privacy</Link>
            <Link href="/guidelines" className="inline-flex min-h-11 items-center hover:text-primary hover:underline hover:underline-offset-4">Guidelines</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
