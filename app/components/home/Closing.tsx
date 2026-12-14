'use client'

import Image from 'next/image';
import { motion } from 'framer-motion';
import { InkButton } from './ui';

export default function Closing() {
  return (
    <section className="relative overflow-hidden bg-cream">
      <div className="absolute inset-0">
        <Image
          src="/images/branding/kitchen.png"
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-[50%_65%]"
        />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-eggshell via-eggshell/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-eggshell via-eggshell/40 to-transparent" />
      </div>

      <div className="relative container mx-auto max-w-7xl px-6 py-28 lg:py-44 flex justify-center">
        <motion.div
          initial={{ opacity: 0, y: 30, rotate: 0 }}
          whileInView={{ opacity: 1, y: 0, rotate: -1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-xl bg-eggshell rounded-[6px] border border-cast-iron/10 shadow-[0_40px_80px_-30px_rgba(44,26,14,0.5)] px-8 py-12 sm:px-14 sm:py-16 text-center"
        >
          {/* Tape */}
          <span
            className="absolute -top-3 left-1/2 -translate-x-1/2 rotate-2 w-28 h-7 bg-tomato/25 border border-tomato/20"
            aria-hidden="true"
          />

          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-steel mb-6">The last page</p>
          <h2 className="font-display font-semibold text-cast-iron text-[clamp(2.4rem,5vw,3.75rem)] leading-[1] tracking-[-0.03em] mb-5">
            Start your <em className="font-normal">cookbook.</em>
          </h2>
          <p className="text-steel text-lg leading-relaxed max-w-sm mx-auto mb-10">
            Stop losing good dinners to open tabs and screenshots. Your first 15 recipes are on us.
          </p>
          <InkButton href="/signup">Get started free</InkButton>
        </motion.div>
      </div>
    </section>
  );
}
