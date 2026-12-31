'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useAuth } from '@/app/context/AuthContext';
import { useInApp } from '@/app/hooks/useInApp';
import { fullLoad, loadedAsStartScreen, setSignedInCookie } from '@/app/lib/startScreen';
import Logo from '@/app/components/Logo';
import { HoldOpeningScreen } from '@/app/components/OpeningScreen';
import { ArrowIcon } from '@/app/components/editorial/ui';
import { BANANA_BREAD, Brushed, RecipePaper } from '@/app/components/editorial/paper';

const ease = [0.22, 1, 0.36, 1] as const;
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay, ease },
});

/**
 * What the app opens to instead of the website's home page. Signed in, it goes straight to
 * the cookbook. Signed out: the home page's hero in one screen, with the sage running to the
 * edges and up behind the status bar (see startScreen.ts), then the two ways in on cream.
 * signedInBefore: this phone had someone signed in when the page was loaded.
 */
export default function AppWelcome({ signedInBefore = false }: { signedInBefore?: boolean }) {
  const { user, loading } = useAuth();
  const inApp = useInApp();
  const router = useRouter();
  // Reached from another page, so it's about to load again (below).
  const [fromElsewhere] = useState(() => typeof window !== 'undefined' && !loadedAsStartScreen());

  useEffect(() => {
    if (!inApp) {
      if (user) router.replace('/recipes');
      return;
    }
    const loadedHere = loadedAsStartScreen();
    if (user) {
      setSignedInCookie(true);
      if (loadedHere && !signedInBefore) fullLoad('/recipes', true);
      else router.replace('/recipes');
    } else if (!loading && (signedInBefore || !loadedHere)) {
      // Just signed out, or came from another page: load again to draw behind the status bar.
      setSignedInCookie(false);
      fullLoad('/welcome', true);
    }
  }, [user, loading, inApp, router, signedInBefore]);

  // Signed in here before, so most likely on the way to the cookbook: don't flash the pitch.
  if (user || signedInBefore || (inApp && fromElsewhere)) return <HoldOpeningScreen />;

  // A full load, so the next page gets the normal status bar.
  const leave = (path: string) => (e: MouseEvent) => {
    if (!inApp) return;
    e.preventDefault();
    fullLoad(path);
  };

  return (
    <main className="h-[100dvh] min-h-[32rem] bg-mint flex flex-col pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <section className="paper-grain flex-1 min-h-0 flex flex-col bg-pistachio overflow-hidden px-6 pt-[calc(env(safe-area-inset-top)+clamp(1rem,3dvh,1.75rem))]">
        <motion.div {...rise(0)}>
          <Logo className="h-[clamp(2.5rem,7dvh,3.5rem)] w-auto" variant="green" />
        </motion.div>

        <motion.h1
          {...rise(0.1)}
          className="mt-[clamp(0.75rem,3dvh,1.75rem)] font-display font-semibold text-spruce text-[clamp(2.1rem,min(12.5vw,6.6dvh),4rem)] leading-[0.95] tracking-[-0.035em]"
        >
          Your recipes,
          <br />
          <Brushed><em className="font-normal">minus the</em></Brushed>
          <br />
          clutter.
        </motion.h1>

        {/* The recipe page runs off the bottom of the panel, with the corgis sat in front */}
        <div className="relative flex-1 min-h-0 mt-[clamp(1.25rem,4dvh,2.25rem)]">
          <div className="absolute top-0 left-1/2 w-[23rem] -translate-x-1/2 scale-[0.72] origin-top">
            <RecipePaper recipe={BANANA_BREAD} />
          </div>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.45, ease }}
            className="absolute inset-x-0 bottom-0 z-10 h-[54%] flex justify-center"
          >
            <Image
              src="/images/branding/ollie_arthur.png"
              alt="Ollie and Arthur, the Syft corgis"
              width={1006}
              height={728}
              priority
              sizes="(max-width: 640px) 80vw, 420px"
              className="h-full w-auto object-contain object-bottom drop-shadow-[0_14px_16px_rgba(var(--shadow-rgb),0.25)]"
            />
          </motion.div>
        </div>
      </section>

      <motion.div {...rise(0.3)} className="w-full max-w-md mx-auto px-6 pt-5 flex flex-col">
        <Link
          href="/signup"
          onClick={leave('/signup')}
          className="flex items-center justify-between rounded-full bg-garden text-white pl-7 pr-2 py-2 text-lg font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden"
        >
          Start your cookbook
          <span className="w-11 h-11 rounded-full bg-lemon text-spruce flex items-center justify-center">
            <ArrowIcon className="w-5 h-5" />
          </span>
        </Link>
        <Link
          href="/login"
          onClick={leave('/login')}
          className="mt-1 flex items-center justify-center rounded-full py-3 font-bold text-spruce focus-visible:outline-2 focus-visible:outline-garden"
        >
          I already have an account
        </Link>
      </motion.div>
    </main>
  );
}
