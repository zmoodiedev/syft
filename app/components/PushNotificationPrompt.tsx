'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/app/context/AuthContext';
import { useBottomSpace } from '@/app/hooks/useBottomSpace';
import { usePushNotification } from '@/app/hooks/usePushNotification';
import { COOKIE_CONSENT_EVENT, getCookieChoice } from '@/app/lib/consent';
import { hasNativePush, nativePushChoice, nativePushState, syncNativePush } from '@/app/lib/nativePush';

const PROMPTED_KEY = 'syft_push_prompted';

export default function PushNotificationPrompt() {
  const { user } = useAuth();
  const { isSupported, subscribe } = usePushNotification();
  const [visible, setVisible] = useState(false);
  const prompt = useRef<HTMLElement>(null);
  useBottomSpace(prompt, visible);

  // In the app: keep this phone registered with whoever is signed in.
  useEffect(() => {
    if (user && hasNativePush()) syncNativePush(user).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || !isSupported) return;
    if (localStorage.getItem(PROMPTED_KEY)) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const onConsent = () => { timer = setTimeout(() => setVisible(true), 800); };

    const canAsk = async () => {
      if (hasNativePush()) return !nativePushChoice() && (await nativePushState()) !== 'denied';
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as { standalone?: boolean }).standalone === true;
      return isStandalone && Notification.permission === 'default';
    };

    canAsk().catch(() => false).then(ok => {
      if (!ok || cancelled) return;
      // One ask at a time: wait for the cookie banner to be dismissed first.
      if (getCookieChoice()) setVisible(true);
      else window.addEventListener(COOKIE_CONSENT_EVENT, onConsent, { once: true });
    });
    return () => {
      cancelled = true;
      window.removeEventListener(COOKIE_CONSENT_EVENT, onConsent);
      clearTimeout(timer);
    };
  }, [user, isSupported]);

  const dismiss = () => {
    localStorage.setItem(PROMPTED_KEY, '1');
    setVisible(false);
  };

  const handleEnable = async () => {
    localStorage.setItem(PROMPTED_KEY, '1');
    setVisible(false);
    await subscribe();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.section
          ref={prompt}
          aria-label="Notifications"
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed z-50 left-3 right-3 bottom-[calc(var(--app-bottom,0px)+max(0.75rem,env(safe-area-inset-bottom)))] sm:left-auto sm:right-5 sm:bottom-5 sm:w-[23rem] rounded-2xl bg-mint border-2 border-spruce/10 shadow-[0_18px_40px_-18px_rgba(var(--shadow-rgb),0.45)] p-4 sm:p-5"
        >
          <div className="flex gap-3.5">
            <Image
              src="/images/branding/chef_ollie.png"
              alt=""
              width={56}
              height={65}
              className="w-12 h-auto shrink-0 self-start"
            />
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-spruce text-xl leading-tight tracking-[-0.02em]">
                Want a heads-up?
              </h2>
              <p className="mt-1 text-sm text-moss leading-relaxed">
                We&rsquo;ll let you know when a friend sends you a recipe or a friend request.
              </p>
              <div className="mt-3.5 flex items-center gap-4">
                <button
                  onClick={handleEnable}
                  className="rounded-full bg-garden text-white px-5 py-2 text-sm font-bold transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
                >
                  Turn on
                </button>
                <button
                  onClick={dismiss}
                  className="text-sm font-bold text-moss hover:text-spruce transition-colors"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
