'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Header from '@/app/components/Header';
import Footer from '@/app/components/Footer';
import { useAuth } from '@/app/context/AuthContext';
import { useInApp } from '@/app/hooks/useInApp';
import { useUnreadNotifications } from '@/app/hooks/useUnreadNotifications';
import { setSignedInCookie } from '@/app/lib/startScreen';
import AppTopBar from './AppTopBar';
import AppTabBar from './AppTabBar';

/** Height the tab bar takes at the bottom, so pinned bars and prompts can sit above it. */
const TAB_BAR_SPACE = 'calc(4rem + env(safe-area-inset-bottom))';

/**
 * The frame around every page in (main): the website header and footer, or, in the Android
 * app when signed in, a slim top bar and a bottom tab bar.
 */
export default function MainChrome({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const inApp = useInApp();
  const appNav = inApp && !!user;
  const pathname = usePathname();
  const router = useRouter();
  // The app has no website home page. A full load of / is swapped for the start screen by
  // middleware.ts, but moves inside the page (signing out, a logo, "back home" links) skip
  // the server, so catch them here.
  const offHome = inApp && pathname === '/';

  useEffect(() => {
    if (offHome) router.replace(user ? '/recipes' : '/welcome');
  }, [offHome, user, router]);

  if (offHome) return <div className="min-h-[100dvh] bg-mint" />;

  if (!appNav || !user) {
    return (
      <>
        <Header />
        {children}
        <Footer />
      </>
    );
  }
  return <AppFrame uid={user.uid}>{children}</AppFrame>;
}

function AppFrame({ uid, children }: { uid: string; children: React.ReactNode }) {
  const { user } = useAuth();
  const unread = useUnreadNotifications(user);

  // Next launch, the server skips the start screen.
  useEffect(() => setSignedInCookie(true), []);

  useEffect(() => {
    document.documentElement.style.setProperty('--app-bottom', TAB_BAR_SPACE);
    return () => { document.documentElement.style.removeProperty('--app-bottom'); };
  }, []);

  return (
    <>
      <AppTopBar />
      {children}
      <div aria-hidden="true" style={{ height: TAB_BAR_SPACE }} />
      <Suspense fallback={null}>
        <AppTabBar uid={uid} activityCount={unread} />
      </Suspense>
    </>
  );
}
