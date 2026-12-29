'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

/** Stands in for plan and billing pages inside the Android app, which doesn't sell Pro (see useInApp). */
export default function NotInApp() {
  return (
    <div className="bg-mint min-h-[70vh]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="container mx-auto max-w-xl px-6 pt-16 pb-24"
      >
        <h1 className="font-display font-semibold text-spruce text-[clamp(2.25rem,5vw,3rem)] leading-[1] tracking-[-0.03em]">
          Plans are on the website.
        </h1>
        <p className="mt-4 text-moss leading-relaxed">
          You can change your plan on the Syft website. Sign in with the same account and it works here too.
        </p>
        <Link
          href="/recipes"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-garden text-white px-6 py-3 font-bold transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden"
        >
          Back to my recipes
        </Link>
      </motion.div>
    </div>
  );
}
