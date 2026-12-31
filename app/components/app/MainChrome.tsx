'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Header from '@/app/components/Header';
import Footer from '@/app/components/Footer';
import { HoldOpeningScreen } from '@/app/components/OpeningScreen';
import { useAuth } from '@/app/context/AuthContext';
import { useInApp } from '@/app/hooks/useInApp';
import { useUnreadNotifications } from '@/app/hooks/useUnreadNotifications';
import { setSignedInCookie } from '@/app/lib/startScreen';
import AppTopBar from './AppTopBar';
import AppTabBar from './AppTabBar';

/**
 * The frame around every page in (main). The website has a header and footer. The Android app,
 * signed in, has a slim top bar instead. Signed-in people get the bottom tab bar in the app and
 * on phones. globals.css sets --app-bottom from data-tab-bar, so pinned bars sit above it.
 */
export default function MainChrome({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const inApp = useInApp();
  const appNav = inApp && !!user;
  const unread = useUnreadNotifications(user);
  const pathname = usePathname();
  const router = useRouter();
  // The app has no website home page. A full load of / is swapped for the start screen by
  // middleware.ts, but moves inside the page (signing out, a logo, "back home" links) skip
  // the server, so catch them here.
  const offHome = inApp && pathname === '/';
  const tabBar = !user ? null : inApp ? 'app' : 'phone';

  useEffect(() => {
    if (offHome) router.replace(user ? '/recipes' : '/welcome');
  }, [offHome, user, router]);

  // Next launch, the server skips the start screen.
  useEffect(() => { if (appNav) setSignedInCookie(true); }, [appNav]);

  useEffect(() => {
    if (!tabBar) return;
    document.documentElement.dataset.tabBar = tabBar;
    return () => { delete document.documentElement.dataset.tabBar; };
  }, [tabBar]);

  if (offHome) return <HoldOpeningScreen />;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-garden focus:px-5 focus:py-3 focus:font-bold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-spruce"
      >
        Skip to content
      </a>
      {appNav ? <AppTopBar /> : <Header unread={unread} />}
      <main id="main" tabIndex={-1} className="focus:outline-none">{children}</main>
      {!appNav && <Footer />}
      {user && (
        <>
          <div aria-hidden="true" className="h-[var(--tab-bar,0px)]" />
          <Suspense fallback={null}>
            <AppTabBar uid={user.uid} activityCount={unread} phoneOnly={!appNav} />
          </Suspense>
        </>
      )}
    </>
  );
}
