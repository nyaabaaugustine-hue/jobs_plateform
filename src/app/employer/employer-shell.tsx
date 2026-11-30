

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart, Briefcase, Building, Inbox, MessageSquare, PlusCircle, Users, Home, Search, CreditCard, Bell } from 'lucide-react';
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
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import DashboardHeader from '@/components/shared/dashboard-header';
import { DashboardTopBar } from '@/components/shared/dashboard-top-bar';
import { ThemeToggle } from '@/components/theme-toggle';
import { RoleSwitcher } from '@/components/shared/role-switcher';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { MobileBottomNav } from '@/components/shared/mobile-bottom-nav';
import { SignOutButton } from '@/components/shared/sign-out-button';
import type { UserRole } from '@/lib/types';

type ShellUser = { name?: string | null; email?: string | null; label?: string };

function EmployerNav({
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
  const companyLogo = PlaceHolderImages.find((img) => img.id === 'company-logo-1');

  const handleLinkClick = () => {
    setOpenMobile(false);
  };
  
  const menuItems = [
    {
      group: 'Hiring',
      items: [
        { href: '/employer', label: 'Employer dashboard', icon: <Home /> },
        { href: '/employer/jobs', label: 'Jobs', icon: <Briefcase /> },
        { href: '/employer/applicants', label: 'Applicants', icon: <Users /> },
        { href: '/browse-candidates', label: 'Browse Candidates', icon: <Search /> },
        { href: '/employer/analytics', label: 'Hiring analytics', icon: <BarChart /> },
      ]
    },
    {
      group: 'Communication',
      items: [
        { href: '/employer/messages', label: 'Messages', icon: <MessageSquare /> },
        { href: '/employer/inquiries', label: 'Inquiries', icon: <Inbox /> },
      ]
    },
     {
      group: 'Account',
      items: [
        { href: '/employer/company-profile', label: 'Company Profile', icon: <Building /> },
        { href: '/employer/settings?tab=team', label: 'Team Members', icon: <Users /> },
        { href: '/employer/settings?tab=billing', label: 'Billing', icon: <CreditCard /> },
        { href: '/employer/settings?tab=notifications', label: 'Notifications', icon: <Bell /> },
      ]
    },
  ];

  return (
    <Sidebar aria-label="Employer navigation">
      <SidebarHeader>
        <div className="mt-2">
          <RoleSwitcher roles={roles} currentRole={role} />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {menuItems.map((group) => (
            <SidebarGroup key={group.group}>
              <SidebarGroupLabel>{group.group}</SidebarGroupLabel>
              {group.items.map((item) => {
                 const isSettingsActive = pathname === '/employer/settings' && item.href.startsWith('/employer/settings');
                 const isGeneralActive = pathname === item.href || (item.href !== '/employer' && pathname.startsWith(item.href) && !item.href.startsWith('/employer/settings'));
                return (
                 <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    asChild
                    tooltip={item.label}
                    isActive={isSettingsActive || isGeneralActive}
                  >
                    <Link
                      href={item.href}
                      onClick={handleLinkClick}
                      aria-current={isSettingsActive || isGeneralActive ? 'page' : undefined}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                )
              })}
            </SidebarGroup>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
         <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[6%] border">
            {companyLogo ? (
              <Image
                src={companyLogo.imageUrl}
                alt="Company Logo"
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
            ) : (
              <span className="text-lg font-bold text-primary">II</span>
            )}
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold">{user?.name ?? 'Innovate Inc.'}</p>
            <p className="text-xs text-muted-foreground">{user?.email ?? user?.label ?? 'Employer account'}</p>
          </div>
          <ThemeToggle />
          <SignOutButton />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

export default function EmployerShell({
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
        <EmployerNav user={user} role={role} roles={roles} />
        <SidebarInset>
             <DashboardTopBar user={user} />
<DashboardHeader />
             <div className="mx-auto w-full max-w-[1400px] flex-1 bg-secondary/50 p-4 pb-20 sm:p-6 md:pb-8 lg:p-8">
                <Breadcrumbs />
                {children}
            </div>
            <MobileBottomNav
              items={[
                { href: '/employer', label: 'Overview', icon: Home },
                { href: '/employer/jobs', label: 'Jobs', icon: Briefcase },
                { href: '/employer/applicants', label: 'Applicants', icon: Users },
                { href: '/employer/messages', label: 'Messages', icon: MessageSquare },
              ]}
            />
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

