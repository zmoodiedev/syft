'use client'

import { motion } from 'framer-motion';
import { useAuth } from '@/app/context/AuthContext';
import { InkButton } from '@/app/components/editorial/ui';
import PassedAround from '@/app/components/editorial/PassedAround';

export default function Closing() {
  const { user } = useAuth();

  return (
    <section className="paper-grain overflow-hidden bg-pistachio">
      <PassedAround layout="wide" />

      <div className="relative container mx-auto max-w-7xl px-6 py-40 lg:py-48 flex justify-center">
        <motion.div
          initial={{ opacity: 0, y: 30, rotate: 0 }}
          whileInView={{ opacity: 1, y: 0, rotate: -1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-xl bg-white rounded-[6px] border border-spruce/10 shadow-[0_40px_80px_-30px_rgba(var(--shadow-rgb),0.5)] px-8 py-12 sm:px-14 sm:py-16 text-center"
        >
          {/* Tape */}
          <span
            className="absolute -top-3 left-1/2 -translate-x-1/2 rotate-2 w-28 h-7 bg-lemon/90 border border-lemon"
            aria-hidden="true"
          />

          <h2 className="font-display font-semibold text-spruce text-[clamp(2.4rem,5vw,3.75rem)] leading-[1] tracking-[-0.03em] mb-5">
            Start your cookbook.
          </h2>
          <p className="text-moss text-lg leading-relaxed max-w-sm mx-auto mb-10">
            Save the recipes you love, and pass the good ones on.{!user && ' Your first 15 are on us.'}
          </p>
          <InkButton href={user ? '/add-recipe' : '/signup'}>
            {user ? 'Add a recipe' : 'Get started free'}
          </InkButton>
        </motion.div>
      </div>
    </section>
  );
}
