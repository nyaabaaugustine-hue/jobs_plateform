
'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAppReady } from '@/context/loading-provider';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import Image from 'next/image';

export default function GlobalLoader() {
  const { isReady } = useAppReady();
  const [visible, setVisible] = useState(false);
  const logoImage = PlaceHolderImages.find((p) => p.id === 'main-logo');

  // Delay the splash so fast loads/navigations never flash a full-screen overlay.
  useEffect(() => {
    if (isReady) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 250);
    return () => window.clearTimeout(timer);
  }, [isReady]);

  const logoVariants = {
    initial: { opacity: 0, scale: 0.9, y: 10 },
    animate: { 
      opacity: 1, 
      scale: 1, 
      y: 0,
      transition: { 
        duration: 0.3, 
        ease: [0.22, 1, 0.36, 1] 
      } 
    },
  };

  // Unmount immediately when ready: relying on an animated exit keeps an opaque,
  // full-screen overlay above the page whenever animations are paused (background
  // tab, reduced motion, throttled device), which hides all page content.
  if (isReady || !visible) return null;

  return (
    <motion.div
      key="loader"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-background"
      role="status"
      aria-live="polite"
      aria-label="Loading Chapel Hill"
    >
          <div className="relative flex flex-col items-center gap-10">
            {logoImage && (
              <motion.div
                variants={logoVariants}
                className="relative"
              >
                <div className="relative z-10 bg-white p-8 rounded-3xl shadow-[0_15px_40px_rgba(0,0,0,0.1)] border border-border/10">
                  <Image
                    src={logoImage.imageUrl}
                    alt="Chapel Hill Logo"
                    width={215}
                    height={40}
                    className="object-contain"
                    priority
                  />
                </div>
                <motion.div 
                  animate={{ 
                    scale: [1, 1.2, 1],
                    opacity: [0.2, 0.5, 0.2]
                  }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  className="absolute -inset-12 bg-primary/20 blur-[60px] -z-10 rounded-full" 
                />
              </motion.div>
            )}
            
            <div className="flex flex-col items-center gap-4">
                <div className="w-48 h-1 bg-muted rounded-full overflow-hidden">
                    <motion.div 
                        initial={{ x: '-100%' }}
                        animate={{ x: '100%' }}
                        transition={{ 
                            repeat: Infinity, 
                            duration: 0.8, 
                            ease: "linear" 
                        }}
                        className="w-full h-full bg-primary"
                    />
                </div>
                <p className="text-[10px] font-bold tracking-[0.4em] uppercase text-muted-foreground">
                    Initializing
                </p>
            </div>
          </div>
    </motion.div>
  );
}
