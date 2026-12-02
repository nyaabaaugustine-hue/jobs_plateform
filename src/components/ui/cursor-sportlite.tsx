'use client';

import * as React from 'react';
import { useEffect } from 'react';

/**
 * CursorSportLite - Custom cursor effect with trailing particles
 * Creates a stylish cursor with a subtle trail/glow effect
 */
export interface CursorSportLiteProps {
  /** Color of the cursor trail */
  color?: string;
  /** Size of the cursor trail in pixels */
  size?: number;
  /** Opacity of the cursor trail */
  opacity?: number;
  /** Whether the effect is active */
  active?: boolean;
}

/**
 * SportLiteCursor - A stylish custom cursor with trail effect
 * Note: This component modifies the DOM directly via useEffect.
 * It should be mounted once at the app root level.
 */
export const SportLiteCursor = React.forwardRef<
  HTMLDivElement,
  CursorSportLiteProps
>(({ color = 'rgba(102, 122, 234, 0.6)', size = 30, opacity = 0.6, active = true, ...props }, ref) => {
  useEffect(() => {
    if (!active) return;

    // Create the main cursor element
    const cursor = document.createElement('div');
    cursor.style.cssText = `
      position: fixed;
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 9999;
      background: ${color};
      opacity: ${opacity};
      transform: translate(-50%, -50%);
      transition: opacity 0.2s ease-out;
      mix-blend-mode: difference;
    `;

    // Create the trail element
    const trail = document.createElement('div');
    trail.style.cssText = `
      position: fixed;
      width: ${size * 1.5}px;
      height: ${size * 1.5}px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 9998;
      background: ${color};
      opacity: ${opacity * 0.3};
      transform: translate(-50%, -50%);
      transition: width 0.3s, height 0.3s, opacity 0.3s;
      pointer-events: none;
    `;

    document.body.appendChild(cursor);
    document.body.appendChild(trail);

    let mouseX = 0;
    let mouseY = 0;
    let trailX = 0;
    let trailY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX + window.scrollX;
      mouseY = e.clientY + window.scrollY;

      // Smooth follow with slight lag for trail effect
      trailX += (mouseX - trailX) * 0.15;
      trailY += (mouseY - trailY) * 0.15;

      cursor.style.left = `${mouseX - size / 2}px`;
      cursor.style.top = `${mouseY - size / 2}px`;
      trail.style.left = `${trailX - size * 0.75}px`;
      trail.style.top = `${trailY - size * 0.75}px`;
    };

    window.addEventListener('mousemove', handleMouseMove);

    // Cleanup
    return () => {
      document.body.removeChild(cursor);
      document.body.removeChild(trail);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [active, color, size, opacity]);

  // This component renders null - it only modifies the DOM
  return null;
});

SportLiteCursor.displayName = 'SportLiteCursor';