'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart,
  Briefcase,
  Building,
  FileCode,
  Home,
  Inbox,
  LifeBuoy,
  Bell,
  Settings,
  Shield,
  Users,
  Wallet,
  PenSquare,
  LayoutDashboard,
} from 'lucide-react';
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
  SidebarSeparator,
  useSidebar
} from '@/components/ui/sidebar';
import Logo from '@/components/shared/logo';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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

function AdminNav({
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
  const adminAvatar = PlaceHolderImages.find((img) => img.id === 'avatar-2');

  const handleLinkClick = () => {
    setOpenMobile(false);
  };
  
  const menuItems = [
    {
      group: 'Dashboard',
      items: [
        { href: '/admin', label: 'Executive dashboard', icon: <Home /> },
        { href: '/admin/analytics', label: 'Analytics', icon: <BarChart /> },
      ],
    },
    {
      group: 'Management',
      items: [
        { href: '/admin/moderation', label: 'Moderation', icon: <Shield /> },
        { href: '/admin/users', label: 'User management', icon: <Users /> },
        { href: '/admin/jobs', label: 'Job management', icon: <Briefcase /> },
        { href: '/admin/companies', label: 'Company management', icon: <Building /> },
        { href: '/admin/inquiries', label: 'Employer inquiries', icon: <Inbox /> },
        { href: '/admin/content', label: 'Website content', icon: <LayoutDashboard /> },
        { href: '/admin/blog', label: 'Blog management', icon: <PenSquare /> },
        { href: '/admin/financials', label: 'Financials', icon: <Wallet /> },
      ],
    },
    {
        group: 'Platform',
        items: [
            { href: '/admin/settings', label: 'Settings', icon: <Settings /> },
            { href: '/admin/notifications', label: 'Notifications', icon: <Bell /> },
            { href: '/admin/support', label: 'Support center', icon: <LifeBuoy /> },
            { href: '/admin/api-status', label: 'API Status', icon: <FileCode /> },
        ]
    }
  ];
  
  return (
    <Sidebar aria-label="Admin navigation">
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
                    isActive={pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href))}
                  >
                    <Link
                      href={item.href}
                      onClick={handleLinkClick}
                      aria-current={
                        pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href))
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
        </SidebarMenu>
      </SidebarContent>
      <SidebarSeparator />
      <SidebarFooter>
         <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            {adminAvatar && <AvatarImage src={adminAvatar.imageUrl} alt="Admin Avatar" />}
            <AvatarFallback>AD</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <p className="text-sm font-semibold">{user?.name ?? 'Admin User'}</p>
            <p className="text-xs text-muted-foreground">{user?.email ?? user?.label ?? 'Administrator'}</p>
          </div>
          <ThemeToggle />
          <SignOutButton />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

export default function AdminShell({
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
        <AdminNav user={user} role={role} roles={roles} />
        <SidebarInset>
             <DashboardTopBar user={user} />
<DashboardHeader />
             <div
               role="status"
               aria-label="Admin mode active"
               className="flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-center text-xs font-semibold tracking-wide text-warning-foreground"
             >
               <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
               <span>Admin mode — you are viewing the admin console, not the public site.</span>
             </div>
             <div className="mx-auto w-full max-w-[1400px] flex-1 bg-secondary/50 p-4 pb-20 sm:p-6 md:pb-8 lg:p-8">
                <Breadcrumbs />
                {children}
            </div>
            <MobileBottomNav
              items={[
                { href: '/admin', label: 'Overview', icon: Home },
                { href: '/admin/users', label: 'Users', icon: Users },
                { href: '/admin/jobs', label: 'Jobs', icon: Briefcase },
                { href: '/admin/settings', label: 'Settings', icon: Settings },
              ]}
            />
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
