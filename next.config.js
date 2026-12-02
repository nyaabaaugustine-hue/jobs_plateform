/** @type {import('next').NextConfig} */

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const { withSentryConfig } = require('@sentry/nextjs/config');

// CSP (including the Neon Auth `connect-src` origins) lives in
// `src/lib/csp.ts` and is applied per request by `src/middleware.ts`.

const nextConfig = {
  swcMinify: true,
  // Standalone output for non-Vercel hosts (Render) — a self-contained
  // .next/standalone bundle with fewer moving parts and faster cold starts.
  // Vercel ignores/overrides this, so it is opt-in via NEXT_STANDALONE=true
  // (set in render.yaml).
  ...(process.env.NEXT_STANDALONE === 'true' ? { output: 'standalone' } : {}),
  // Lint is not part of the release gate yet (legacy .eslintrc.json vs ESLint 10
  // flat-config mismatch). Skipping the lint step during builds lets `next build`
  // complete so Vercel deploys the latest source (full-width dashboards).
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    // Native/WASM SDKs and socket clients must be loaded from node_modules at
    // runtime instead of being bundled by webpack.
    serverComponentsExternalPackages: [
      '@electric-sql/pglite',
      'postgres',
      'jose',
      'files-sdk',
      '@neon/auth',
      '@neon/realtime',
      '@neon/realtime-drizzle',
      // Genkit pulls the full OpenTelemetry SDK with optional exporters
      // (e.g. jaeger) that webpack cannot resolve; load from node_modules.
      'genkit',
      '@genkit-ai/core',
      '@genkit-ai/google-genai',
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
    ],
    imageSizes: [16, 32, 48, 64, 80, 96, 112, 128, 256, 384],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains',
          },
          // Browser feature gates: nothing on this site needs the powerful
          // surfaces, so deny them outright (PRODUCTION_AUDIT.md §4.5 gap).
          {
            key: 'Permissions-Policy',
            value:
              'camera=(), microphone=(), geolocation=(), payment=(), usb=(), ' +
              'interest-cohort=(), display-capture=(), idle-detection=()',
          },
          // Process isolation for the app's own documents.
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          // Reveal fewer origin details to cross-origin subresource callers.
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'same-origin',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          // Legacy alias kept for older crawlers.
          {
            key: 'X-XSS-Protection',
            value: '0',
          },
        ],
      },
    ];
  },
};

module.exports = withBundleAnalyzer(
  withSentryConfig(nextConfig, {
    org: process.env.SENTRY_ORG || "chapelhill",
    project: process.env.SENTRY_PROJECT || "chapel-hill",
    authToken: process.env.SENTRY_AUTH_TOKEN,
    silent: !process.env.CI,
    widenClientFileUpload: true,
  }),
);
