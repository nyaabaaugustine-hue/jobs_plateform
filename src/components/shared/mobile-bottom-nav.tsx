'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, FileText, UserCircle, Settings, type LucideIcon } from 'lucide-react';
import { useFloatingBottomSurface } from '@/lib/floating-bottom';
import { cn } from '@/lib/utils';

export type MobileNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const DEFAULT_ITEMS: MobileNavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: Home },
  { href: '/dashboard/applications', label: 'Applications', icon: FileText },
  { href: '/dashboard/profile', label: 'Profile', icon: UserCircle },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

export function MobileBottomNav({ items = DEFAULT_ITEMS }: { items?: MobileNavItem[] }) {
  const pathname = usePathname();
  const navRef = useFloatingBottomSurface<HTMLElement>();

  return (
    <nav ref={navRef} aria-label="Mobile dashboard navigation" className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-2 py-1 backdrop-blur md:hidden">
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.href !== '/dashboard' && item.href !== '/employer' && item.href !== '/admin' && pathname.startsWith(item.href));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-medium text-muted-foreground transition-colors duration-200 hover:bg-secondary/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]',
                  active && 'bg-primary/10 font-semibold text-primary',
                )}
              >
                <Icon className={cn('h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-110', active && 'text-primary')} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
