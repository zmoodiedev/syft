'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import Logo from '@/app/components/Logo';

/**
 * Split layout for login/signup: the kitchen illustration with a taped paper note on the left
 * (large screens), the form on parchment on the right.
 */
export default function AuthShell({
  note,
  children,
  wide = false,
}: {
  note: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-screen flex bg-eggshell">
      {/* Illustration side */}
      <aside className="hidden lg:block relative lg:w-[44%] overflow-hidden bg-cream">
        <Image
          src="/images/branding/kitchen.png"
          alt=""
          fill
          priority
          sizes="44vw"
          className="object-cover object-[50%_60%]"
        />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-cream/80 to-transparent" aria-hidden="true" />

        <Link href="/" aria-label="Syft home" className="absolute top-10 left-12 z-10 transition-opacity hover:opacity-80">
          <Logo className="h-[34px] w-auto text-cast-iron" />
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 24, rotate: 0 }}
          animate={{ opacity: 1, y: 0, rotate: -1.5 }}
          transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="absolute left-12 right-12 top-1/2 -translate-y-1/2 max-w-sm bg-eggshell rounded-[6px] border border-cast-iron/10 shadow-[0_40px_80px_-30px_rgba(44,26,14,0.5)] px-9 py-10"
        >
          <span
            className="absolute -top-3 left-1/2 -translate-x-1/2 rotate-2 w-24 h-6 bg-tomato/25 border border-tomato/20"
            aria-hidden="true"
          />
          <div className="font-display font-semibold text-cast-iron text-[2.1rem] leading-[1.05] tracking-[-0.025em] text-balance">
            {note}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="absolute bottom-8 right-10 w-[170px] pointer-events-none"
        >
          <Image
            src="/images/branding/chef_ollie.png"
            alt=""
            width={776}
            height={903}
            sizes="170px"
            className="w-full h-auto drop-shadow-[0_18px_20px_rgba(44,26,14,0.3)]"
          />
        </motion.div>
      </aside>

      {/* Form side */}
      <main className="paper-grain flex-1 flex flex-col px-6 sm:px-10 py-10">
        <Link href="/" aria-label="Syft home" className="lg:hidden self-start mb-10 transition-opacity hover:opacity-80">
          <Logo className="h-[32px] w-auto text-cast-iron" />
        </Link>

        <div className="flex-1 flex items-center justify-center">
          <div className={`w-full ${wide ? 'max-w-lg' : 'max-w-md'}`}>{children}</div>
        </div>

        <nav aria-label="Legal" className="mt-10 flex justify-center gap-5 text-xs text-steel/70">
          <Link href="/privacy-policy" className="hover:text-cast-iron transition-colors">Privacy Policy</Link>
          <Link href="/terms-of-service" className="hover:text-cast-iron transition-colors">Terms of Service</Link>
        </nav>
      </main>
    </div>
  );
}
