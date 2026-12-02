// @ts-expect-error next-pwa does not ship TypeScript declarations
import nextPWA from 'next-pwa';
// @ts-expect-error next-pwa does not ship TypeScript declarations
import runtimeCachingDefaults from 'next-pwa/cache';

const withPWA = nextPWA({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development', // Disables caching during dev mode
  register: true,
  skipWaiting: true,
  runtimeCaching: [
    {
      urlPattern: ({ url }: { url: URL }) =>
        url.origin === self.origin && url.pathname.startsWith('/api/'),
      handler: 'NetworkOnly',
      method: 'GET',
    },
    ...runtimeCachingDefaults,
  ],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.137.1'],
  // next-pwa adds webpack config; acknowledge Turbopack for dev (PWA disabled there)
  turbopack: {},
};

export default withPWA(nextConfig);