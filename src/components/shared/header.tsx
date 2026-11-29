'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ChevronDown, LayoutDashboard, Loader2, LogOut, Menu, Search } from 'lucide-react';
import Logo from './logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '../theme-toggle';
import { useNeonAuth } from '@/components/neon-auth-provider';
import PostJobButton from './post-job-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

type NavLink = {
  label: string;
  href: string;
  subItems: { label: string; href: string }[];
};

const navLinks: NavLink[] = [
  {
    label: 'Home',
    href: '/',
    subItems: [
      { label: 'About us', href: '/about' },
      { label: 'Contact us', href: '/contacts' },
      { label: 'Community guidelines', href: '/guidelines' },
      { label: 'FAQ', href: '/#faq' },
    ],
  },
  {
    label: 'Job seekers',
    href: '/jobs',
    subItems: [
      { label: 'Browse jobs', href: '/jobs' },
      { label: 'Top companies', href: '/companies' },
      { label: 'Student opportunities', href: '/opportunities' },
      { label: 'My dashboard', href: '/dashboard' },
    ],
  },
  {
    label: 'Employers',
    href: '/pricing',
    subItems: [
      { label: 'Post a job', href: '/admin/jobs/new' },
      { label: 'Browse candidates', href: '/browse-candidates' },
      { label: 'Pricing plans', href: '/pricing' },
      { label: 'Employer portal', href: '/employer' },
    ],
  },
  {
    label: 'Resources',
    href: '/blog',
    subItems: [
      { label: 'News & blog', href: '/blog' },
      { label: 'Events & meetups', href: '/events' },
      { label: 'Careers', href: '/careers' },
      { label: 'Homepage features', href: '/features' },
    ],
  },
];

function initials(name?: string | null, email?: string | null) {
  const source = name?.trim() || email || '?';
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, isUserLoading, signOut } = useNeonAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [mobileSearch, setMobileSearch] = useState('');

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  const dashboardHref =
    role === 'admin'
      ? '/admin'
      : role === 'employer' || role === 'recruiter' || role === 'hiringManager'
        ? '/employer'
        : '/dashboard';

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await signOut();
    setIsSigningOut(false);
    setIsOpen(false);
    router.push('/');
  };

  const close = () => setIsOpen(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-6 lg:px-12">
        <div className="flex min-w-0 items-center gap-10">
          <Link href="/" className="shrink-0 rounded-lg" aria-label="Chapel Hill home">
            <Logo />
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => {
              const active = isActive(link.href) || link.subItems.some((item) => isActive(item.href));
              return (
                <DropdownMenu key={link.label}>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={`${link.label} menu`}
                      aria-haspopup="menu"
                      className={cn(
                        'relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
                        'after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:transition-transform after:scale-x-0 hover:after:scale-x-100',
                        active ? 'text-primary after:scale-x-100' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {link.label}
                      <ChevronDown className="h-3.5 w-3.5 opacity-60 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="start"
                    className="w-60 rounded-xl border-border bg-card/95 p-2 shadow-elev-3 backdrop-blur-xl"
                  >
                    {link.subItems.map((subItem) => (
                      <DropdownMenuItem key={subItem.label} asChild>
                        <Link
                          href={subItem.href}
                          aria-current={isActive(subItem.href) ? 'page' : undefined}
                          className={cn(
                            'cursor-pointer rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                            isActive(subItem.href)
                              ? 'bg-primary/10 text-primary'
                              : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                          )}
                        >
                          {subItem.label}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />
            <PostJobButton
              variant="outline"
              className="h-10 rounded-xl border-border px-4 text-sm font-semibold"
            >
              Post a job
            </PostJobButton>
            {isUserLoading ? (
              <div className="flex items-center gap-2" aria-hidden="true">
                <div className="h-10 w-20 animate-pulse rounded-xl bg-muted" />
                <div className="h-10 w-28 animate-pulse rounded-xl bg-muted" />
              </div>
            ) : user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-11 gap-2 rounded-xl px-2 text-sm font-semibold text-foreground hover:bg-secondary sm:px-3"
                    aria-label="Account menu"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {initials(user.displayName || user.name, user.email)}
                    </span>
                    <span className="hidden max-w-28 truncate lg:inline">
                      {user.displayName || user.name || user.email}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 rounded-xl border-border bg-card/95 p-2 shadow-elev-3 backdrop-blur-xl">
                  <DropdownMenuLabel className="px-3 py-2">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {user.displayName || user.name || 'Your account'}
                    </span>
                    <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
                    {role && <span className="mt-1 block text-xs font-medium capitalize text-primary">{role}</span>}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={dashboardHref} className="cursor-pointer rounded-lg px-3 py-2.5 text-sm font-medium">
                      <LayoutDashboard className="mr-2 h-4 w-4" aria-hidden="true" />
                      Go to dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild disabled={isSigningOut}>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full cursor-pointer items-center rounded-lg px-3 py-2.5 text-sm font-medium text-destructive focus:text-destructive"
                    >
                      {isSigningOut ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                      )}
                      Sign out
                    </button>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Button variant="ghost" className="h-10 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:text-primary" asChild>
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button className="h-10 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-elev-1 transition-all hover:bg-primary/90 hover:shadow-elev-2" asChild>
                  <Link href="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="h-11 w-11 rounded-xl border-border hover:bg-secondary">
                  <Menu className="h-5 w-5" aria-hidden="true" />
                  <span className="sr-only">Open navigation menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[min(88vw,340px)] border-l border-border bg-background p-0">
                <SheetHeader className="border-b border-border px-6 py-5 text-left">
                  <SheetTitle><Logo /></SheetTitle>
                </SheetHeader>
                <div className="flex h-[calc(100vh-84px)] flex-col">
                  <form
                    className="border-b border-border px-6 py-4"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const query = mobileSearch.trim();
                      router.push(query ? `/jobs?keyword=${encodeURIComponent(query)}` : '/jobs');
                      close();
                    }}
                  >
                    <label htmlFor="mobile-job-search" className="sr-only">Search jobs</label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="mobile-job-search"
                        type="search"
                        value={mobileSearch}
                        onChange={(event) => setMobileSearch(event.target.value)}
                        placeholder="Search jobs"
                        className="h-12 rounded-xl ps-10 text-base"
                      />
                    </div>
                  </form>

                  <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-6 py-2">
                    {navLinks.map((link) => (
                      <details key={link.label} className="group border-b border-border/60 py-3 last:border-0">
                        <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-2 text-sm font-semibold text-foreground marker:hidden">
                          {link.label}
                          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <div className="mt-2 flex flex-col gap-1 pb-1">
                          {link.subItems.map((sub) => (
                            <Link
                              key={sub.label}
                              href={sub.href}
                              onClick={close}
                              aria-current={isActive(sub.href) ? 'page' : undefined}
                              className={cn(
                                'flex min-h-11 items-center rounded-lg px-3 py-2 text-sm transition-colors',
                                isActive(sub.href)
                                  ? 'bg-primary/10 font-medium text-primary'
                                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                              )}
                            >
                              {sub.label}
                            </Link>
                          ))}
                        </div>
                      </details>
                    ))}
                  </nav>

                  <div className="flex flex-col gap-2 border-t border-border bg-secondary/30 px-6 py-5">
                    {user ? (
                      <>
                        <Button className="h-12 w-full rounded-xl text-sm font-semibold" asChild onClick={close}>
                          <Link href={dashboardHref}><LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard</Link>
                        </Button>
                        <Button
                          variant="outline"
                          className="h-12 w-full rounded-xl text-sm font-semibold text-destructive"
                          onClick={handleSignOut}
                          disabled={isSigningOut}
                        >
                          {isSigningOut ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
                          Sign out
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button variant="outline" className="h-12 w-full rounded-xl text-sm font-semibold" asChild onClick={close}>
                          <Link href="/login">Sign in</Link>
                        </Button>
                        <Button className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground" asChild onClick={close}>
                          <Link href="/register">Get started</Link>
                        </Button>
                      </>
                    )}
                    <PostJobButton variant="outline" className="h-12 w-full rounded-xl text-sm font-semibold" onClick={close}>
                      Post a job
                    </PostJobButton>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
