'use client';

import { SignOutButton } from '@/components/shared/sign-out-button';
import { ThemeToggle } from '@/components/theme-toggle';
import { SidebarTrigger } from '@/components/ui/sidebar';
import Logo from '@/components/shared/logo';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlaceHolderImages } from '@/lib/placeholder-images';

interface DashboardTopBarProps {
  user?: { name?: string | null; email?: string | null };
  showLogo?: boolean;
}

export function DashboardTopBar({ user, showLogo = true }: DashboardTopBarProps) {
  const avatarImage = PlaceHolderImages.find((img) => img.id === 'avatar-2');

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-primary/10 bg-background/95 px-4 backdrop-blur-sm md:px-6">
      <div className="flex items-center gap-3">
        <SidebarTrigger />
        {showLogo && <Logo />}
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 md:flex">
          <Avatar className="h-8 w-8 ring-2 ring-primary/20">
            {avatarImage && <AvatarImage src={avatarImage.imageUrl} alt="User avatar" />}
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">{user?.name?.charAt(0) ?? 'U'}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-none text-foreground">{user?.name ?? 'User'}</span>
            <span className="text-xs text-muted-foreground leading-none">{user?.email ?? ''}</span>
          </div>
        </div>
        <ThemeToggle />
        <SignOutButton />
      </div>
    </header>
  );
}