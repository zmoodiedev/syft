'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';

export default function ComingSoonPage() {
  return (
    <div className="min-h-screen bg-mint flex flex-col items-center justify-center px-6 text-center">

      {/* Ollie */}
      <div className="mb-8">
        <Image
          src="/images/branding/chef_ollie.png"
          alt="Ollie the Syft mascot"
          width={140}
          height={140}
          priority
        />
      </div>

      {/* Logo */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="mb-6"
      >
        <Image
          src="/images/branding/syft-wordmark-colour.svg"
          alt="Syft"
          width={160}
          height={74}
          priority
        />
      </motion.div>

      {/* Headline */}
      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="font-display text-4xl md:text-5xl font-bold text-spruce mb-4"
        style={{ fontFamily: 'var(--font-baloo_2)' }}
      >
        Something good is cooking.
      </motion.h1>

      {/* Subline */}
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="text-moss text-lg max-w-sm leading-relaxed"
      >
        Syft is a recipe manager built for people who actually cook. We&apos;re putting the finishing touches on it now.
      </motion.p>

      {/* Legal links */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.35 }}
        className="mt-12 flex items-center gap-4 text-xs text-moss/50"
      >
        <Link href="/privacy-policy" className="hover:text-moss transition-colors">Privacy Policy</Link>
        <span>·</span>
        <Link href="/terms-of-service" className="hover:text-moss transition-colors">Terms of Service</Link>
      </motion.div>

    </div>
  );
}
