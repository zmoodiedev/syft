'use client'

import Image from 'next/image';
import { motion } from 'framer-motion';
import { BANANA_BREAD, RecipePaper } from '@/app/components/editorial/paper';

/** The hero's signature piece: a clean recipe page, the way Syft saves it. */
export default function RecipeSpecimen() {
  return (
    <div className="relative mx-auto w-full max-w-[540px] lg:ml-auto lg:mr-0">
      <RecipePaper recipe={BANANA_BREAD} label="Example of a recipe saved in Syft">
        <div className="mt-8 flex justify-start sm:justify-end pr-20 sm:pr-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-garden/15 bg-pistachio/70 px-3.5 py-1.5 text-xs font-bold text-spruce">
            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
              <circle cx="10" cy="10" r="3.5" />
              <path d="M10 1.5v2.5M10 16v2.5M1.5 10H4M16 10h2.5M4 4l1.8 1.8M14.2 14.2 16 16M4 16l1.8-1.8M14.2 5.8 16 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Screen stays on while you cook
          </span>
        </div>
      </RecipePaper>

      {/* Ollie, sitting by the page */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.5 }}
        className="absolute -bottom-16 -right-3 sm:right-auto sm:-bottom-8 sm:-left-36 lg:-left-44 z-10 w-[110px] sm:w-[160px] lg:w-[200px] pointer-events-none"
      >
        <Image
          src="/images/branding/chef_ollie.png"
          alt="Ollie, the Syft mascot, in a chef hat"
          width={776}
          height={903}
          priority
          sizes="(min-width: 1024px) 210px, 180px"
          className="w-full h-auto drop-shadow-[0_18px_20px_rgba(var(--shadow-rgb),0.25)]"
        />
      </motion.div>
    </div>
  );
}
