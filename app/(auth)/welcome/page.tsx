import { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import AppWelcome from '@/app/components/AppWelcome';
import { APP_SIGNED_IN_COOKIE } from '@/app/lib/startScreen';

export const metadata: Metadata = {
  title: 'Welcome to Syft',
  robots: { index: false, follow: false },
};

const signedInBefore = async () => (await cookies()).get(APP_SIGNED_IN_COOKIE)?.value === '1';

/** In the app, lets the green run up behind the status bar (see startScreen.ts). */
export async function generateViewport(): Promise<Viewport> {
  const inApp = /\bSyftApp\//.test((await headers()).get('user-agent') ?? '');
  return {
    width: 'device-width',
    initialScale: 1,
    ...(inApp && !(await signedInBefore()) && { viewportFit: 'cover' as const }),
  };
}

/** The app's start screen. middleware.ts serves it at "/" inside the Android app. */
export default async function WelcomePage() {
  return <AppWelcome signedInBefore={await signedInBefore()} />;
}
