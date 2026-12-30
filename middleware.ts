import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const COMING_SOON = process.env.COMING_SOON === 'true';

// The Android app adds "SyftApp/" to its user agent (see app/hooks/useInApp.ts).
const IN_APP = /\bSyftApp\//;

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The app opens to its own start screen, not the marketing page. A rewrite keeps the URL
  // (and the staging bypass query the app starts with) as it is.
  if (pathname === '/' && IN_APP.test(request.headers.get('user-agent') ?? '')) {
    return NextResponse.rewrite(new URL('/welcome', request.url));
  }

  if (!COMING_SOON) return NextResponse.next();

  // Pass through: the splash page itself, legal pages, static files, and API routes
  if (
    pathname === '/coming-soon' ||
    pathname === '/privacy-policy' ||
    pathname === '/delete-account' ||
    pathname === '/terms-of-service' ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/images/') ||
    /\.(?:ico|png|jpg|jpeg|svg|webp|gif|txt|xml|webmanifest)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL('/coming-soon', request.url));
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
