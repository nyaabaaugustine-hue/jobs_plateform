'use client';

import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { usePathname } from 'next/navigation';

const LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  profile: 'My Profile',
  applications: 'My Applications',
  posts: 'My Blog Posts',
  settings: 'Settings',
  employer: 'Employer',
  admin: 'Admin',
  users: 'Users',
  companies: 'Companies',
  jobs: 'Jobs',
  analytics: 'Analytics',
  financials: 'Financials',
  moderation: 'Moderation',
  notifications: 'Notifications',
  support: 'Support',
  content: 'Content',
  blog: 'Blog',
  'api-status': 'API Status',
  applicants: 'Applicants',
  messages: 'Messages',
  'new': 'New',
};

function labelFor(segment: string) {
  return LABELS[segment] ?? segment.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function Breadcrumbs({ labels }: { labels?: Record<string, string> }) {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) return null;

  const crumbs = segments.map((segment, index) => ({
    label: labels?.[segment] ?? labelFor(segment),
    href: '/' + segments.slice(0, index + 1).join('/'),
    isLast: index === segments.length - 1,
  }));

  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
      <Link href="/" className="flex items-center gap-1 hover:text-foreground">
        <Home className="h-3.5 w-3.5" />
        Home
      </Link>
      {crumbs.map((crumb, index) => (
        <span key={crumb.href} className="flex items-center gap-1">
          {index > 0 && (
            <ChevronRight
              className="h-3.5 w-3.5"
              aria-hidden="true"
            />
          )}
          {crumb.isLast ? (
            <span
              aria-current="page"
              className="font-medium text-foreground"
            >
              {crumb.label}
            </span>
          ) : (
            <Link href={crumb.href} className="hover:text-foreground">
              {crumb.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
