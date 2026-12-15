import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only allow images from known sources
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },   // Google profile photos
      { protocol: 'https', hostname: 'firebasestorage.googleapis.com' },
    ],
  },

  // Production optimizations
  reactStrictMode: true,

  // Compiler options
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
  },

  // Server actions config
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', 'syft.app', 'syft.cooking', 'bs-local.com:3000', 'bs-local.com'],
    },
  },

  transpilePackages: ['framer-motion'],

  // Basic hardening for every response. (A full Content-Security-Policy is a separate job:
  // it has to allow Firebase, Stripe, Cloudinary, Google Analytics and the Font Awesome kit.)
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
      ],
    }];
  },

  // The roadmap page was removed; send old links home instead of to the login wall.
  async redirects() {
    return [{ source: '/roadmap', destination: '/', permanent: false }];
  },
};

export default nextConfig;
