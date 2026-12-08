import crypto from 'crypto';
import { fileURLToPath } from 'url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    // Build-time switch for the menu item; the routes check the server flags.
    NEXT_PUBLIC_EQUIPMENT_MENU:
      process.env.EQUIPMENT_MARKETPLACE_ENABLED === 'true' &&
      process.env.EQUIPMENT_CATALOG_ENABLED === 'true'
        ? 'true'
        : 'false',
  },
  // Enable React strict mode for better development experience
  reactStrictMode: true,

  // No "X-Powered-By: Next.js" header.
  poweredByHeader: false,

  // Metadata here only reads local translations. Keep it in the initial head
  // for every crawler/link preview, even on the dynamic holding home page.
  htmlLimitedBots: /.*/,

  // marked ships ESM only; next/jest reads this list to transform it in tests.
  transpilePackages: ['marked'],

  // Guides are read from content/ at build time; keep them in the trace in
  // case a page is ever rendered on demand.
  outputFileTracingIncludes: {
    '/[locale]/opengraph-image': ['./public/brand/fonts/*.ttf'],
    '/[locale]/insights': ['./content/insights/**/*'],
    '/[locale]/insights/[slug]': ['./content/insights/**/*'],
    '/[locale]/insights/[slug]/opengraph-image': [
      './content/insights/**/*',
      './public/brand/fonts/*.ttf',
    ],
  },

  // Image optimization
  images: {
    domains: ['images.unsplash.com', 'source.unsplash.com', 'localhost'],
    formats: ['image/avif', 'image/webp'],
    // Optimised copies live at least an hour (Next default: 60 s). Sources
    // with a longer max-age (public/brand: a day) keep theirs; listing photos
    // send s-maxage=3600, so a moderated photo never outlives that.
    minimumCacheTTL: 3600,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },

  // Compiler options
  compiler: {
    // Remove console logs in production
    removeConsole: process.env.NODE_ENV === 'production',
  },

  // Experimental features
  experimental: {
    // Add experimental features if needed
  },

  // Headers for security and caching
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      // Home page and mineral hubs render per request (force-dynamic), so a
      // card taken off the showcase leaves them within 5 minutes. Only
      // Vercel's CDN keeps the HTML: max-age without stale-while-revalidate,
      // so an expired copy is never served (an ISR page was, 38–43 min).
      // Next's own Cache-Control stays no-store for browsers; RSC requests
      // (client navigation, prefetch) are not stored at all.
      ...[
        { source: '/:locale(ru|kz|en|zh)', maxAge: 240 },
        { source: '/:locale(ru|kz|en|zh)/minerals/:mineral', maxAge: 300 },
      ].map(({ source, maxAge }) => ({
        source,
        missing: [{ type: 'header', key: 'rsc' }],
        headers: [
          { key: 'Vercel-CDN-Cache-Control', value: `max-age=${maxAge}` },
        ],
      })),
      // Public files without a content hash in the name: a day in the
      // browser, then a background revalidation for a week. Not immutable,
      // because a replaced file keeps its URL. (/_next/static is hashed and
      // cached by Next itself; there is no public/static folder.)
      ...['/brand/:path*', '/offers/:path*'].map((source) => ({
        source,
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      })),
    ];
  },

  // Webpack configuration
  webpack: (config, { isServer }) => {
    // React 19.3 fix for replayed host components during hydration (#418 on
    // /leads), backported into the React canary bundled with Next 15.5.
    // See scripts/webpack/react-dom-replay-hydration-loader.cjs.
    config.module.rules.push({
      test: /[\\/]next[\\/]dist[\\/]compiled[\\/]react-dom[\\/]cjs[\\/]react-dom-client\.(production|development)\.js$/,
      loader: fileURLToPath(
        new URL(
          './scripts/webpack/react-dom-replay-hydration-loader.cjs',
          import.meta.url
        )
      ),
    });
    // Separate persistent cache: node_modules modules are cached by package
    // version, so a cache from before the loader must not be reused.
    if (config.cache && typeof config.cache === 'object') {
      config.cache.version = `${config.cache.version}|react-dom-replay-hydration-1`;
    }

    // Optimization for client-side bundle
    if (!isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            default: false,
            vendors: false,
            framework: {
              name: 'framework',
              chunks: 'all',
              test: /(?<!node_modules.*)[\\/]node_modules[\\/](react|react-dom|scheduler|prop-types|use-subscription)[\\/]/,
              priority: 40,
              enforce: true,
            },
            lib: {
              test(module) {
                return (
                  module.size() > 160000 &&
                  /node_modules[/\\]/.test(module.identifier())
                );
              },
              name(module) {
                const hash = crypto.createHash('sha1');
                hash.update(module.identifier());
                return hash.digest('hex').substring(0, 8);
              },
              priority: 30,
              minChunks: 1,
              reuseExistingChunk: true,
            },
            commons: {
              name: 'commons',
              chunks: 'all',
              minChunks: 2,
              priority: 20,
            },
            shared: {
              name(module, chunks) {
                return (
                  crypto
                    .createHash('sha1')
                    .update(chunks.reduce((acc, chunk) => acc + chunk.name, ''))
                    .digest('hex') + (isServer ? '-server' : '')
                );
              },
              priority: 10,
              minChunks: 2,
              reuseExistingChunk: true,
            },
          },
          maxAsyncRequests: 25,
          maxInitialRequests: 25,
        },
      };
    }

    return config;
  },
};

export default nextConfig;
