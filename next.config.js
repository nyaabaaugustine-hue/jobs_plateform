/** @type {import('next').NextConfig} */

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const { withSentryConfig } = require('@sentry/nextjs/config');

// CSP (including the Neon Auth `connect-src` origins) lives in
// `src/lib/csp.ts` and is applied per request by `src/middleware.ts`.

const nextConfig = {
  swcMinify: true,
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
      '@aws-sdk/client-s3',
      '@aws-sdk/s3-presigned-post',
      '@aws-sdk/s3-request-presigner',
      '@neon/auth',
      '@neon/realtime',
      '@neon/realtime-drizzle',
      'ws',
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
