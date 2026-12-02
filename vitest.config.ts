import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/**
 * Unit-test runner for pure server logic (resilience utilities, query
 * helpers, env validation). Integration/chaos drills live in the manual
 * runbook (FAULT_TOLERANCE_PLAN.md §8) — these tests are the fast safety net.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
