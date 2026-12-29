'use client'

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePWAInstall } from '@/app/hooks/usePWAInstall';
import { useAuth } from '@/app/context/AuthContext';
import RecipeSpecimen from './RecipeSpecimen';
import { InkButton, BrushStroke } from '@/app/components/editorial/ui';

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
});

export default function HomeHero() {
  const { canInstall, isIOS, triggerInstall } = usePWAInstall();
  const { user } = useAuth();
  const [showIOSHint, setShowIOSHint] = useState(false);

  return (
    <section className="paper-grain bg-pistachio overflow-hidden">
      <div className="container mx-auto max-w-7xl px-6 pt-32 lg:pt-40 pb-24 lg:pb-32 grid grid-cols-1 lg:grid-cols-12 gap-20 lg:gap-10 items-center">

        <div className="lg:col-span-6">
          <motion.h1
            {...rise(0.1)}
            className="font-display font-semibold text-spruce text-[clamp(3.1rem,7.2vw,6.4rem)] leading-[0.93] tracking-[-0.035em] mb-8"
          >
            Your recipes,
            <br />
            <span className="relative inline-block">
              <em className="relative z-10 font-normal">minus the</em>
              <motion.span
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.7, delay: 0.8, ease: [0.65, 0, 0.35, 1] }}
                className="absolute left-[-2%] right-[-4%] bottom-[0.02em] h-[0.32em] origin-left text-lemon"
                aria-hidden="true"
              >
                <BrushStroke className="w-full h-full" />
              </motion.span>
            </span>
            <br />
            clutter.
          </motion.h1>

          <motion.p {...rise(0.2)} className="text-lg lg:text-xl text-moss max-w-[30rem] leading-relaxed mb-11">
            Paste a link from any recipe site. Syft keeps the ingredients and the steps, drops the ads and the essay, and files it in your own cookbook.
          </motion.p>

          <motion.div {...rise(0.3)} className="flex flex-col items-start sm:flex-row sm:items-center gap-5 sm:gap-7">
            <InkButton href={user ? '/add-recipe' : '/login'}>
              {user ? 'Add a recipe' : 'Start your cookbook'}
            </InkButton>
            {!user && (
              <p className="text-sm text-moss leading-snug">
                Free for your first 15 recipes.
                <br />
                No card needed.
              </p>
            )}
          </motion.div>

          {canInstall && (
            <motion.div {...rise(0.4)} className="relative mt-8 lg:hidden">
              <button
                onClick={() => (isIOS ? setShowIOSHint((h) => !h) : triggerInstall())}
                className="inline-flex items-center gap-2 text-sm font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4"
              >
                <i className="fa-solid fa-download text-xs" aria-hidden="true" />
                Add Syft to your home screen
              </button>

              <AnimatePresence>
                {showIOSHint && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.2 }}
                    className="absolute left-0 top-full mt-3 w-72 bg-spruce text-white text-sm rounded-2xl px-4 py-3 shadow-lg z-20"
                  >
                    <p className="font-bold mb-1">Install on iPhone</p>
                    <p className="text-white/70 leading-snug">
                      Tap <span className="font-bold text-white">Share</span> at the bottom of Safari, then <span className="font-bold text-white">Add to Home Screen</span>.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </div>

        <div className="lg:col-span-6 pl-4 sm:pl-16 lg:pl-0">
          <RecipeSpecimen />
        </div>
      </div>
    </section>
  );
}
