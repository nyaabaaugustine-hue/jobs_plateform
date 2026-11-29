import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, Briefcase, LineChart, ShieldCheck } from 'lucide-react';
import Logo from './logo';

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: 'Verified employers',
    body: 'Listings are checked before they go live, so you never chase a dead end.',
  },
  {
    icon: Briefcase,
    title: 'Curated openings',
    body: 'Roles matched to your skills and location — not an endless unfiltered feed.',
  },
  {
    icon: LineChart,
    title: 'Everything in one place',
    body: 'Track applications, interviews and follow-ups from a single dashboard.',
  },
];

type AuthShellProps = {
  /** Small label above the title, e.g. "Welcome back". */
  eyebrow?: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Rendered centred under the form (e.g. "Don't have an account?"). */
  footer?: ReactNode;
  /** Optional editorial photo for the branded auth panel. */
  showcaseImage?: string;
  showcaseAlt?: string;
};

/**
 * Shared layout for the public auth routes (login / register / forgot-password).
 *
 * Desktop shows a branded, token-based value panel beside the form; mobile
 * collapses to the form with a compact brand bar. Deliberately not a
 * stock photo with a flat scrim — that read as generic and hurt legibility.
 */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  showcaseImage,
  showcaseAlt = 'Chapel Hill community',
}: AuthShellProps) {
  return (
    <main id="main-content" className="flex-1 bg-background">
      <div className="mx-auto grid min-h-[calc(100svh-72px)] max-w-7xl grid-cols-1 lg:grid-cols-2">
        {/* Brand panel — desktop only. */}
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-primary to-accent p-10 lg:flex lg:flex-col xl:p-14">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-foreground/10 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-gold/20 blur-3xl"
            aria-hidden="true"
          />

          <Link href="/" className="relative z-10 inline-flex w-fit rounded-lg" aria-label="Chapel Hill home">
            <Logo />
          </Link>

          <div className="relative z-10 flex flex-1 items-center gap-8 py-8">
            <div className="min-w-0 flex-1 space-y-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">
                  Chapel Hill Careers
                </p>
                <h2 className="mt-4 font-headline text-4xl font-bold leading-tight text-primary-foreground">
                  Where ambition meets opportunity.
                </h2>
              </div>
              <ul className="space-y-5">
                {BENEFITS.map(({ icon: Icon, title: benefitTitle, body }) => (
                  <li key={benefitTitle} className="flex gap-4">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15 text-primary-foreground">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-semibold text-primary-foreground">{benefitTitle}</p>
                      <p className="text-sm text-primary-foreground/80">{body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {showcaseImage && (
              <div className="relative hidden h-[360px] w-[34%] shrink-0 overflow-hidden rounded-[2rem] border border-white/20 bg-primary-foreground/10 shadow-[0_30px_70px_rgba(0,0,0,0.3)] lg:block xl:h-[420px]">
                <Image
                  src={showcaseImage}
                  alt={showcaseAlt}
                  fill
                  priority
                  sizes="(min-width: 1280px) 28vw, (min-width: 1024px) 32vw, 0px"
                  className="object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary/70 via-primary/5 to-transparent"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute inset-x-5 bottom-5 h-1 rounded-full bg-gradient-to-r from-gold via-primary-foreground/60 to-transparent"
                  aria-hidden="true"
                />
              </div>
            )}
          </div>

          <p className="relative z-10 text-xs text-primary-foreground/60">
            © {new Date().getFullYear()} Chapel Hill Jobs
          </p>
        </aside>

        {/* Form column. */}
        <section className="flex flex-col justify-center px-5 py-10 sm:px-8 lg:px-12">
          <div className="mx-auto w-full max-w-md">
            {showcaseImage && (
              <div className="relative mb-8 aspect-[16/9] overflow-hidden rounded-2xl border border-border shadow-lg lg:hidden">
                <Image
                  src={showcaseImage}
                  alt={showcaseAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 0px"
                  className="object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/45 to-transparent"
                  aria-hidden="true"
                />
              </div>
            )}
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Link href="/" aria-label="Chapel Hill home">
                <Logo />
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
              </Link>
            </div>

            <Link
              href="/"
              className="mb-8 hidden items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground lg:inline-flex"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home
            </Link>

            {eyebrow && (
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
            )}
            <h1 className="font-headline text-3xl font-bold tracking-tight text-foreground">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>

            <div className="mt-8">{children}</div>

            {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
