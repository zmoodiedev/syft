'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { COOKIE_CONSENT_EVENT, CookieChoice, getCookieChoice, setCookieChoice } from '@/app/lib/consent';
import { useBottomSpace } from '@/app/hooks/useBottomSpace';
import { useInApp } from '@/app/hooks/useInApp';

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();
  const inApp = useInApp();
  // It would cover both buttons on the app's start screen, so it waits for the next one.
  // Analytics stays off until there's an answer either way.
  const onStartScreen = inApp && (pathname === '/' || pathname === '/welcome');
  const showing = visible && !onStartScreen;
  const banner = useRef<HTMLElement>(null);
  useBottomSpace(banner, showing);

  useEffect(() => {
    const sync = () => setVisible(!getCookieChoice());
    sync();
    // Chosen on the cookie page instead: hide the banner.
    window.addEventListener(COOKIE_CONSENT_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, sync);
  }, []);

  const choose = (choice: CookieChoice) => {
    setVisible(false);
    setCookieChoice(choice);
  };

  return (
    <AnimatePresence>
      {showing && (
        <motion.section
          ref={banner}
          aria-label="Cookies"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed z-50 left-3 right-3 bottom-[calc(var(--app-bottom,0px)+max(0.75rem,env(safe-area-inset-bottom)))] sm:left-5 sm:right-auto sm:bottom-5 sm:w-[22rem] rounded-2xl bg-pistachio-soft border-2 border-spruce/10 shadow-[0_18px_40px_-18px_rgba(var(--shadow-rgb),0.45)] p-4 sm:p-5"
        >
          <p className="text-sm text-spruce leading-relaxed">
            <span className="font-bold">Cookies keep you signed in.</span> With your OK, Google Analytics also shows us how Syft gets used. No ads, ever.{' '}
            <Link href="/cookie-preferences" className="font-bold underline decoration-garden decoration-2 underline-offset-4 hover:decoration-spruce">
              What we use
            </Link>
          </p>
          <div className="mt-3.5 flex items-center gap-4">
            <button
              onClick={() => choose('accepted')}
              className="rounded-full bg-garden text-white px-5 py-2 text-sm font-bold transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
            >
              Sounds good
            </button>
            <button
              onClick={() => choose('essential')}
              className="text-sm font-bold text-moss hover:text-spruce transition-colors"
            >
              Essentials only
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
