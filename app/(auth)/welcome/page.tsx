import { Metadata } from 'next';
import AppWelcome from '@/app/components/AppWelcome';

export const metadata: Metadata = {
  title: 'Welcome to Syft',
  robots: { index: false, follow: false },
};

/** The app's start screen. middleware.ts serves it at "/" inside the Android app. */
export default function WelcomePage() {
  return <AppWelcome />;
}
