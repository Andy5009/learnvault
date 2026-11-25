// @ts-expect-error next-pwa does not ship TypeScript declarations
import nextPWA from 'next-pwa';

const withPWA = nextPWA({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development', // Disables caching during dev mode
  register: true,
  skipWaiting: true,
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.137.1'],
  // next-pwa adds webpack config; acknowledge Turbopack for dev (PWA disabled there)
  turbopack: {},
};

export default withPWA(nextConfig);