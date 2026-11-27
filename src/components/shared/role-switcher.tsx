'use client';

import Link from 'next/link';
import { Check, ChevronsUpDown, Shield, Briefcase, Users, UserCircle, Building2, type LucideIcon } from 'lucide-react';
import type { UserRole } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ROLE_META: Record<
  UserRole,
  { label: string; href: string; icon: LucideIcon }
> = {
  jobSeeker: { label: 'Job Seeker', href: '/dashboard', icon: UserCircle },
  employer: { label: 'Employer', href: '/employer', icon: Briefcase },
  recruiter: { label: 'Recruiter', href: '/employer', icon: Users },
  hiringManager: { label: 'Hiring Manager', href: '/employer', icon: Building2 },
  admin: { label: 'Admin', href: '/admin', icon: Shield },
};

export function RoleSwitcher({
  roles,
  currentRole,
}: {
  roles: UserRole[];
  currentRole: UserRole;
}) {
  const uniqueRoles = Array.from(new Set(roles));
  const current = ROLE_META[currentRole];
  const CurrentIcon = current.icon;

  if (uniqueRoles.length <= 1) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-sidebar-border px-2 py-1.5 text-xs text-sidebar-foreground/70">
        <CurrentIcon className="h-4 w-4" />
        <span>{current.label}</span>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="w-full justify-between gap-2">
          <span className="flex items-center gap-2">
            <CurrentIcon className="h-4 w-4" />
            {current.label}
          </span>
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>Switch role</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {uniqueRoles.map((role) => {
          const meta = ROLE_META[role];
          const Icon = meta.icon;
          return (
            <DropdownMenuItem key={role} asChild>
              <Link href={meta.href} className="flex items-center gap-2">
                <Icon className="h-4 w-4" />
                <span className="flex-1">{meta.label}</span>
                {role === currentRole && <Check className="h-4 w-4" />}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
