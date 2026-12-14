'use client'

import Image from 'next/image';
import { motion } from 'framer-motion';

const ingredients = [
  ['115 g', 'butter, browned'],
  ['3', 'very ripe bananas'],
  ['150 g', 'brown sugar'],
  ['2', 'eggs'],
  ['1 tsp', 'vanilla'],
  ['190 g', 'flour'],
  ['1 tsp', 'baking soda'],
];

const steps = [
  'Brown the butter until it smells nutty. Let it cool a little.',
  'Mash the bananas. Whisk in the butter, sugar, eggs and vanilla.',
  'Fold in the flour and soda. Stop as soon as it comes together.',
  'Bake at 175°C for 55 to 60 minutes.',
];

/** The hero's signature piece: a clean recipe page, the way Syft saves it. */
export default function RecipeSpecimen() {
  return (
    <div className="relative mx-auto w-full max-w-[540px] lg:ml-auto lg:mr-0">

      {/* Margin note */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 1.1 }}
        className="hidden md:flex absolute -top-14 right-4 z-20 items-start gap-1 text-cast-iron/70"
      >
        <span className="font-display italic text-lg leading-tight text-right">
          the whole recipe.<br />nothing else.
        </span>
        <svg viewBox="0 0 60 60" className="w-12 h-12 mt-3 text-tomato" fill="none" aria-hidden="true">
          <path d="M4 6c22 0 40 12 42 40" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M38 38l8 10 7-11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </motion.div>

      {/* Paper stack behind */}
      <motion.div
        initial={{ opacity: 0, rotate: 0 }}
        animate={{ opacity: 1, rotate: -4 }}
        transition={{ duration: 0.8, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 bg-cream rounded-[6px] border border-cast-iron/10 shadow-sm"
        aria-hidden="true"
      />
      <motion.div
        initial={{ opacity: 0, rotate: 0 }}
        animate={{ opacity: 1, rotate: 2.5 }}
        transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 bg-[#F6EBD5] rounded-[6px] border border-cast-iron/10"
        aria-hidden="true"
      />

      {/* The page */}
      <motion.article
        initial={{ opacity: 0, y: 30, rotate: 0 }}
        animate={{ opacity: 1, y: 0, rotate: -0.75 }}
        transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        className="relative bg-white rounded-[6px] border border-cast-iron/10 shadow-[0_30px_60px_-25px_rgba(44,26,14,0.35)] px-7 py-8 sm:px-10 sm:py-10"
        aria-label="Example of a recipe saved in Syft"
      >
        <div className="flex items-center justify-between text-[0.7rem] font-bold uppercase tracking-[0.18em] text-steel/80 mb-6">
          <span className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-light-green" aria-hidden="true" />
            Saved from a food blog
          </span>
          <span className="hidden sm:inline">Baking</span>
        </div>

        <h3 className="font-display text-[2rem] sm:text-[2.4rem] leading-[1.02] tracking-[-0.02em] font-semibold text-cast-iron mb-5">
          Brown Butter<br /><em className="font-normal">Banana Bread</em>
        </h3>

        <dl className="grid grid-cols-3 border-y border-cast-iron/10 divide-x divide-cast-iron/10 mb-7 text-center">
          {[['Prep', '15 min'], ['Bake', '1 hr'], ['Serves', '8']].map(([k, v]) => (
            <div key={k} className="py-3">
              <dt className="text-[0.65rem] uppercase tracking-[0.18em] font-bold text-steel/70">{k}</dt>
              <dd className="font-display text-lg text-cast-iron">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="grid sm:grid-cols-[0.9fr_1.1fr] gap-7 sm:gap-8">
          <div>
            <h4 className="text-[0.7rem] font-body uppercase tracking-[0.18em] font-extrabold text-tomato mb-3">Ingredients</h4>
            <ul className="space-y-1.5 text-sm text-cast-iron">
              {ingredients.map(([qty, item]) => (
                <li key={item} className="flex gap-2 border-b border-dotted border-cast-iron/15 pb-1.5">
                  <span className="w-12 shrink-0 font-bold tabular-nums">{qty}</span>
                  <span className="text-steel">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden sm:block">
            <h4 className="text-[0.7rem] font-body uppercase tracking-[0.18em] font-extrabold text-tomato mb-3">Method</h4>
            <ol className="space-y-3 text-sm text-steel leading-snug">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="font-display italic text-xl leading-none text-cast-iron/40 w-4 shrink-0">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="mt-8 flex justify-start sm:justify-end pr-20 sm:pr-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-light-green/30 bg-light-green/10 px-3.5 py-1.5 text-xs font-bold text-green">
            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
              <circle cx="10" cy="10" r="3.5" />
              <path d="M10 1.5v2.5M10 16v2.5M1.5 10H4M16 10h2.5M4 4l1.8 1.8M14.2 14.2 16 16M4 16l1.8-1.8M14.2 5.8 16 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Screen stays on while you cook
          </span>
        </div>
      </motion.article>

      {/* Ollie, leaning on the page */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="absolute -bottom-16 -right-3 sm:right-auto sm:-bottom-8 sm:-left-36 lg:-left-44 z-10 w-[110px] sm:w-[160px] lg:w-[200px] pointer-events-none"
      >
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Image
            src="/images/branding/chef_ollie.png"
            alt="Ollie, the Syft mascot, in a chef hat"
            width={776}
            height={903}
            priority
            sizes="(min-width: 1024px) 210px, 180px"
            className="w-full h-auto drop-shadow-[0_18px_20px_rgba(44,26,14,0.25)]"
          />
        </motion.div>
      </motion.div>
    </div>
  );
}
