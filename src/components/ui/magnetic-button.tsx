'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * MagneticButton - A button that attracts the mouse cursor
 * Creates a magnetic effect where the button "pulls" the cursor
 */
export interface MagneticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Strength of the magnetic pull (1-10, default 5) */
  strength?: number;
  /** Radius of the magnetic area in pixels (default 200) */
  radius?: number;
}

/**
 * MagneticButton - A button that attracts the mouse cursor
 */
export const MagneticButton = React.forwardRef<
  HTMLButtonElement,
  MagneticButtonProps
>(({ className, strength = 5, radius = 200, children, ...props }, ref) => {
  const buttonRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    const button = buttonRef.current;
    if (!button) return;

    let mouseX = 0;
    let mouseY = 0;
    let buttonX = 0;
    let buttonY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;

      const rect = button.getBoundingClientRect();
      buttonX = rect.left + rect.width / 2;
      buttonY = rect.top + rect.height / 2;

      const dx = mouseX - buttonX;
      const dy = mouseY - buttonY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      const force = (1 - distance / radius) * strength;
      const angle = Math.atan2(dy, dx);
      const pushX = Math.cos(angle) * force;
      const pushY = Math.sin(angle) * force;

      button.style.transform = `translate(${pushX}px, ${pushY}px)`;
    };

    const handleMouseLeave = () => {
      button.style.transform = '';
    };

    window.addEventListener('mousemove', handleMouseMove);
    button.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      button.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [buttonRef, strength, radius]);

  return (
    <button
      ref={buttonRef}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground disabled:border-border disabled:shadow-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
        'relative overflow-hidden',
        className
      )}
      style={{
        position: 'relative',
        transition: 'transform 0.1s ease-out',
      }}
      {...props}
    >
      {children}
    </button>
  );
});

MagneticButton.displayName = 'MagneticButton';