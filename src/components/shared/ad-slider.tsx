'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import AdPanel from './ad-panel';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import {
  buildSponsoredAds,
  type FeaturedCompany,
  type SponsoredAd,
} from '@/lib/featured-companies';

const AD_DISMISSED_KEY = 'chapel_hill_ads_dismissed';

export default function AdSlider() {
  const pathname = usePathname();
  const [ads, setAds] = useState<SponsoredAd[]>([]);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isStopped, setIsStopped] = useState(false);

  const cycleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDashboardPage =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/employer') ||
    pathname === '/hilladmin' ||
    pathname === '/login' ||
    pathname === '/register';

  useEffect(() => {
    if (sessionStorage.getItem(AD_DISMISSED_KEY) === 'true') setIsStopped(true);
  }, []);

  // Resolve curated ad copy to real company UUIDs from Postgres. Fail closed:
  // if lookup fails, no sponsored panel is shown (never a broken /companies/1).
  useEffect(() => {
    if (isDashboardPage) return;
    let cancelled = false;
    fetch('/api/featured-companies', { cache: 'force-cache' })
      .then((response) => (response.ok ? response.json() : { companies: [] }))
      .then((data: { companies?: FeaturedCompany[] }) => {
        if (cancelled) return;
        setAds(
          buildSponsoredAds(data.companies ?? [], (id) =>
            PlaceHolderImages.find((image) => image.id === id),
          ),
        );
      })
      .catch(() => {
        if (!cancelled) setAds([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isDashboardPage]);

  const startCycle = useCallback(() => {
    if (isStopped || isDashboardPage || ads.length === 0) return;

    setIsPanelOpen(true);

    if (cycleTimerRef.current) clearTimeout(cycleTimerRef.current);
    cycleTimerRef.current = setTimeout(() => {
      setIsPanelOpen(false);
      setTimeout(() => {
        if (!isStopped) {
          setCurrentAdIndex((previous) => (previous + 1) % ads.length);
          startCycle();
        }
      }, 2000);
    }, 12000);
  }, [ads.length, isDashboardPage, isStopped]);

  useEffect(() => {
    if (isDashboardPage || ads.length === 0 || isStopped) return;

    initialDelayRef.current = setTimeout(startCycle, 1500);

    return () => {
      if (initialDelayRef.current) clearTimeout(initialDelayRef.current);
      if (cycleTimerRef.current) clearTimeout(cycleTimerRef.current);
    };
  }, [ads.length, isDashboardPage, isStopped, startCycle]);

  const handleClose = () => {
    setIsPanelOpen(false);
    setIsStopped(true);
    sessionStorage.setItem(AD_DISMISSED_KEY, 'true');
  };

  if (isDashboardPage || ads.length === 0 || isStopped) return null;

  return (
    <AdPanel
      isOpen={isPanelOpen}
      onClose={handleClose}
      ad={ads[currentAdIndex % ads.length]}
    />
  );
}
