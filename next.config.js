/** @type {import('next').NextConfig} */

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const { withSentryConfig } = require('@sentry/nextjs/config');

// Browser -> Neon service endpoints. `connect-src` must allow the cross-origin
// Neon Auth server (sign-in/session/JWT), otherwise the CSP falls back to
// default-src 'self' and blocks the identity flow entirely.
// Public, non-secret fallback so a deployed build without the Vercel env var
// still allows the browser to reach Neon Auth from `connect-src`.
const FALLBACK_NEON_AUTH_URL =
  'https://ep-small-moon-bevi35sd.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth';

const authOrigins = [
  process.env.NEXT_PUBLIC_NEON_AUTH_URL,
  process.env.NEON_AUTH_BASE_URL,
  FALLBACK_NEON_AUTH_URL,
]
  .filter(Boolean)
  .map((value) => {
    try {
      return new URL(String(value)).origin;
    } catch {
      return null;
    }
  })
  .filter(Boolean);

const connectSrcEntries = [
  "'self'",
  ...authOrigins,
  ...(process.env.NEON_REALTIME_URL ? [process.env.NEON_REALTIME_URL] : []),
  ...(process.env.AWS_ENDPOINT_URL_S3 ? [process.env.AWS_ENDPOINT_URL_S3] : []),
  "https://*.sentry.io",
];
const connectSrc = [...new Set(connectSrcEntries)].join(' ');

const cspHeader = `
    default-src 'self';
    script-src 'self' 'unsafe-eval' 'unsafe-inline';
    style-src 'self' 'unsafe-inline';
    img-src 'self' blob: data: https://res.cloudinary.com https://images.unsplash.com https://picsum.photos;
    font-src 'self';
    connect-src ${connectSrc};
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-src https://www.google.com https://maps.google.com;
    frame-ancestors 'none';
    upgrade-insecure-requests;
`.replace(/\s{2,}/g, ' ').trim();

const nextConfig = {
  swcMinify: true,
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
    removeConsole: process.env.NODE_ENV === "production",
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
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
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
