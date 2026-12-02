import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Derive up-to-two-character initials from a display name (or email fallback).
 * Pure: no side effects, safe to call with null/undefined.
 */
export function initials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email || '?';
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}
