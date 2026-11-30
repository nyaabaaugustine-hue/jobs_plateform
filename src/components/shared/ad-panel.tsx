'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import { X, ArrowUpRight, Megaphone } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { SponsoredAd } from '@/lib/featured-companies';

interface AdPanelProps {
  isOpen: boolean;
  onClose: () => void;
  ad: SponsoredAd | undefined;
}

export default function AdPanel({ isOpen, onClose, ad }: AdPanelProps) {
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);

    return () => {
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!ad || !ad.company || !ad.image) {
    return null;
  }

  // Hidden below xl so the sponsored panel never covers hero content or the
  // shared floating dock on home/jobs layouts. Same behavior on every page.
  return (
    <aside
      className={cn(
        'fixed bottom-[calc(var(--dock-top-clearance,0px)_+_1.5rem)] left-4 z-[90] hidden max-h-[calc(100dvh_-_var(--dock-top-clearance,0px)_-_5rem)] w-[calc(100vw-2rem)] max-w-[26rem] overflow-y-auto transition-all duration-300 ease-out xl:bottom-4 xl:block xl:max-h-none',
        isOpen
          ? 'visible translate-y-0 opacity-100'
          : 'invisible pointer-events-none translate-y-3 opacity-0'
      )}
      role="complementary"
      aria-labelledby="ad-panel-headline"
    >
      <Card className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card/95 shadow-2xl shadow-black/15 backdrop-blur-xl">
        <div className="relative h-36 overflow-hidden sm:h-40">
          <Image
            src={ad.image.imageUrl}
            alt={ad.headline}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            data-ai-hint={ad.image.imageHint}
            sizes="(max-width: 768px) calc(100vw - 2rem), 416px"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" aria-hidden="true" />
          <span className="absolute bottom-3 left-4 rounded-[6%] border border-white/20 bg-black/45 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-white backdrop-blur-md">
            Sponsored
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close sponsored company panel"
            className="absolute right-3 top-3 h-9 w-9 rounded-[6%] border border-white/20 bg-black/40 text-white backdrop-blur-md hover:bg-black/65 hover:text-white"
            onClick={onClose}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <CardContent className="p-4 sm:p-5">
          <h3 id="ad-panel-headline" className="font-headline text-lg font-semibold leading-snug tracking-tight text-foreground">
            {ad.headline}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {ad.description}
          </p>

          <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-4">
            <Button asChild className="h-10 flex-1 justify-between rounded-xl px-4">
              <Link href={`/companies/${ad.company.id}`}>
                Explore company <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="ghost" className="h-10 rounded-xl px-3 text-muted-foreground hover:text-foreground">
              <Link href="/contacts" aria-label="Advertise with Chapel Hill">
                <Megaphone className="mr-2 h-4 w-4" aria-hidden="true" />
                Advertise
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
