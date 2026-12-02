'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Bookmark, Briefcase, Building, FileText, Home, UserCircle, Settings, PenSquare } from 'lucide-react';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarInset,
  SidebarGroup,
  SidebarGroupLabel,
  useSidebar,
} from '@/components/ui/sidebar';
import Logo from '@/components/shared/logo';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DashboardTopBar } from '@/components/shared/dashboard-top-bar';
import { RoleSwitcher } from '@/components/shared/role-switcher';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { MobileBottomNav } from '@/components/shared/mobile-bottom-nav';
import type { UserRole } from '@/lib/types';

// Inner component to consume the Sidebar context
type ShellUser = { name?: string | null; email?: string | null };

function DashboardNav({
  user,
  role,
  roles,
}: {
  user?: ShellUser;
  role: UserRole;
  roles: UserRole[];
}) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  const handleLinkClick = () => {
    setOpenMobile(false);
  };
  
  const menuItems = [
    {
      group: 'Main',
      items: [
        { href: '/dashboard', label: 'Dashboard', icon: <Home /> },
        { href: '/dashboard/profile', label: 'My Profile', icon: <UserCircle /> },
        { href: '/dashboard/applications', label: 'My Applications', icon: <FileText /> },
        { href: '/dashboard/saved-jobs', label: 'Saved jobs', icon: <Bookmark /> },
        { href: '/dashboard/alerts', label: 'Job alerts', icon: <Bell /> },
      ]
    },
    {
      group: 'Explore',
      items: [
        { href: '/jobs', label: 'Find Jobs', icon: <Briefcase /> },
        { href: '/companies', label: 'Companies', icon: <Building /> },
      ]
    },
    {
      group: 'Community',
      items: [
        { href: '/dashboard/posts', label: 'My Blog Posts', icon: <PenSquare /> },
      ]
    },
  ];

  return (
    <Sidebar aria-label="Dashboard navigation">
      <SidebarHeader>
        <Logo />
        <div className="mt-2">
          <RoleSwitcher roles={roles} currentRole={role} />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {menuItems.map((group) => (
            <SidebarGroup key={group.group}>
              <SidebarGroupLabel>{group.group}</SidebarGroupLabel>
              {group.items.map((item) => (
                 <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    asChild
                    tooltip={item.label}
                    isActive={pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))}
                  >
                    <Link
                      href={item.href}
                      onClick={handleLinkClick}
                      aria-current={
                        pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
                          ? 'page'
                          : undefined
                      }
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarGroup>
          ))}
           <SidebarGroup>
              <SidebarGroupLabel>Account</SidebarGroupLabel>
               <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Settings" isActive={pathname === '/dashboard/settings'}>
                    <Link
                      href="/dashboard/settings"
                      onClick={handleLinkClick}
                      aria-current={pathname === '/dashboard/settings' ? 'page' : undefined}
                    >
                      <Settings />
                      <span>Settings</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
           </SidebarGroup>
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
         <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarFallback>
              {user?.name
                ? user.name
                    .trim()
                    .split(/\s+/)
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()
                : 'U'}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <p className="text-sm font-semibold">{user?.name ?? 'My account'}</p>
            <p className="text-xs text-muted-foreground">{user?.email ?? ''}</p>
          </div>

        </div>
      </SidebarFooter>
    </Sidebar>
  );
}


export default function DashboardShell({
  children,
  user,
  role,
  roles,
}: {
  children: React.ReactNode;
  user?: ShellUser;
  role: UserRole;
  roles: UserRole[];
}) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen bg-background">
        <DashboardNav user={user} role={role} roles={roles} />
        <SidebarInset className="min-w-0">
            <DashboardTopBar user={user} />

            <div className="@container/main min-h-0 min-w-0 w-full flex-1 overflow-x-hidden p-4 pb-20 md:p-6 md:pb-8">
                <div className="flex flex-col gap-4">
                  <Breadcrumbs />
                  {children}
                </div>
            </div>
            <MobileBottomNav />
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
