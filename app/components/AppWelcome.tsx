'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useAuth } from '@/app/context/AuthContext';
import Logo from '@/app/components/Logo';
import { ArrowIcon } from '@/app/components/editorial/ui';

const ease = [0.22, 1, 0.36, 1] as const;
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay, ease },
});

/**
 * What the app opens to instead of the website's home page. Signed in, it goes straight to
 * the cookbook. Signed out: a Garden cover with Ollie and Arthur (it picks up from the Garden
 * launch screen), then the pitch and two ways in.
 */
export default function AppWelcome() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace('/recipes');
  }, [user, router]);

  if (user) return null;

  return (
    <main className="min-h-[100dvh] bg-mint flex flex-col pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      {/* Cover */}
      <motion.section
        initial={{ opacity: 0, scale: 1.03 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease }}
        className="relative mx-3 flex-1 min-h-[15rem] rounded-[2rem] bg-garden overflow-hidden"
      >
        {/* The logo sits centred in the green above the sun, sized to that space */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease }}
          className="absolute inset-x-0 top-0 h-[42%] z-10 flex items-center justify-center pt-2"
        >
          <Logo className="h-[min(112px,72%)] w-auto text-white" accent="lemon" />
        </motion.div>

        {/* Lemon sun the dogs sit in front of */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease }}
          className="absolute left-1/2 -translate-x-1/2 bottom-[-34%] h-[92%] aspect-square rounded-full bg-lemon"
          aria-hidden="true"
        />
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25, ease }}
          className="absolute inset-x-0 bottom-0 flex justify-center px-6"
        >
          <Image
            src="/images/branding/ollie_arthur.png"
            alt="Ollie and Arthur, the Syft corgis"
            width={1006}
            height={728}
            priority
            sizes="(max-width: 640px) 90vw, 420px"
            className="w-full max-w-[24rem] max-h-[min(30dvh,82%)] object-contain object-bottom"
          />
        </motion.div>
      </motion.section>

      {/* Pitch and ways in */}
      <div className="px-6 pt-6">
        <motion.h1
          {...rise(0.35)}
          className="font-display font-semibold text-spruce text-[2.15rem] leading-[1.02] tracking-[-0.03em] text-balance"
        >
          Your recipes, minus the life story.
        </motion.h1>
        <motion.p {...rise(0.42)} className="mt-3 text-moss leading-relaxed max-w-sm">
          Save any recipe without the ads and the essay. Cook from a clean page.
        </motion.p>

        <motion.div {...rise(0.5)} className="mt-6 flex flex-col gap-2 max-w-sm">
          <Link
            href="/signup"
            className="flex items-center justify-between rounded-full bg-garden text-white pl-7 pr-2 py-2 text-lg font-bold shadow-[0_14px_30px_-12px_rgba(13,63,47,0.55)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-spruce"
          >
            Create an account
            <span className="w-11 h-11 rounded-full bg-lemon text-spruce flex items-center justify-center">
              <ArrowIcon className="w-5 h-5" />
            </span>
          </Link>
          <Link
            href="/login"
            className="flex items-center justify-center rounded-full py-3.5 font-bold text-spruce focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-spruce"
          >
            I already have an account
          </Link>
        </motion.div>
      </div>
    </main>
  );
}
