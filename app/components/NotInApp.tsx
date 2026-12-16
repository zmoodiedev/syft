'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

/** Stands in for plan and billing pages inside the Android app, which can't sell Pro. */
export default function NotInApp() {
  return (
    <div className="bg-eggshell min-h-[70vh]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="container mx-auto max-w-xl px-6 pt-16 pb-24"
      >
        <h1 className="font-display font-semibold text-cast-iron text-[clamp(2.25rem,5vw,3rem)] leading-[1] tracking-[-0.03em]">
          Plans aren&rsquo;t in the app.
        </h1>
        <p className="mt-4 text-steel leading-relaxed">
          You can&rsquo;t change your plan from the Syft app. Everything else works the same.
        </p>
        <Link
          href="/recipes"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-cast-iron text-cream px-6 py-3 font-bold transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
        >
          Back to my recipes
        </Link>
      </motion.div>
    </div>
  );
}
