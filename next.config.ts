import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The admin dashboard compares the live Firestore rules with this file.
  outputFileTracingIncludes: { '/api/admin/dashboard': ['./firestore.rules'] },
  // Only allow images from known sources
  images: {
    // Every quality a <Image> asks for has to be listed (75 is the default).
    qualities: [75, 85],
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

  // Firebase's Google sign-in page, served from our own address so people see syft.cooking and not
  // firebaseapp.com. Used where NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN is our domain (production), which
  // also needs https://<domain>/__/auth/handler as a redirect URI on the Google OAuth client.
  async rewrites() {
    return [{ source: '/__/auth/:path*', destination: 'https://syft-c0ebf.firebaseapp.com/__/auth/:path*' }];
  },

  // Basic hardening for every response. (A full Content-Security-Policy is a separate job:
  // it has to allow Firebase, Stripe, Cloudinary, and Google Analytics.)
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
};

export default nextConfig;
