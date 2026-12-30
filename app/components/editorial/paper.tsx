'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { BrushStroke } from './ui';

const ease = [0.22, 1, 0.36, 1] as const;

/** Headline words with a copper brush stroke painted under them. */
export function Brushed({ children, delay = 0.8 }: { children: ReactNode; delay?: number }) {
  return (
    <span className="relative inline-block">
      <span className="relative z-10">{children}</span>
      <motion.span
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.7, delay, ease: [0.65, 0, 0.35, 1] }}
        className="absolute left-[-2%] right-[-4%] bottom-[0.02em] h-[0.32em] origin-left text-lemon"
        aria-hidden="true"
      >
        <BrushStroke className="w-full h-full" />
      </motion.span>
    </span>
  );
}

export interface RecipeCard {
  /** One string per line. */
  title: string[];
  stats: [label: string, value: string][];
  ingredients: [quantity: string, item: string][];
  steps: string[];
}

/** A recipe page on a stack of coloured paper: the site's signature piece. */
export function RecipePaper({
  recipe,
  label,
  children,
}: {
  recipe: RecipeCard;
  /** What it shows, for screen readers. Leave out when it's only decoration. */
  label?: string;
  /** Extra line at the foot of the page. */
  children?: ReactNode;
}) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0, rotate: 0 }}
        animate={{ opacity: 1, rotate: -4 }}
        transition={{ duration: 0.8, delay: 0.35, ease }}
        className="absolute inset-0 bg-lemon rounded-[6px] border border-spruce/10 shadow-sm"
        aria-hidden="true"
      />
      <motion.div
        initial={{ opacity: 0, rotate: 0 }}
        animate={{ opacity: 1, rotate: 2.5 }}
        transition={{ duration: 0.8, delay: 0.25, ease }}
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--color-garden)_30%,var(--color-pistachio))] rounded-[6px] border border-spruce/10"
        aria-hidden="true"
      />

      <motion.article
        initial={{ opacity: 0, y: 30, rotate: 0 }}
        animate={{ opacity: 1, y: 0, rotate: -0.75 }}
        transition={{ duration: 0.8, delay: 0.15, ease }}
        className="relative bg-white rounded-[6px] border border-spruce/10 shadow-[0_30px_60px_-25px_rgba(var(--shadow-rgb),0.35)] px-7 py-8 sm:px-10 sm:py-10"
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <h3 className="font-display text-[2rem] sm:text-[2.4rem] leading-[1.02] tracking-[-0.02em] font-semibold text-spruce mb-5">
          {recipe.title.map((line) => <span key={line} className="block">{line}</span>)}
        </h3>

        <dl className="grid grid-cols-3 border-y border-spruce/10 divide-x divide-spruce/10 mb-7 text-center">
          {recipe.stats.map(([k, v]) => (
            <div key={k} className="py-3">
              <dt className="text-xs font-semibold text-moss/80">{k}</dt>
              <dd className="font-display text-lg text-spruce">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="grid sm:grid-cols-[0.9fr_1.1fr] gap-7 sm:gap-8">
          <div>
            <h4 className="font-display text-lg font-semibold text-spruce mb-2">Ingredients</h4>
            <ul className="space-y-1.5 text-sm text-spruce">
              {recipe.ingredients.map(([qty, item]) => (
                <li key={item} className="flex gap-2 border-b border-dotted border-spruce/15 pb-1.5">
                  <span className="w-12 shrink-0 font-bold tabular-nums">{qty}</span>
                  <span className="text-moss">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden sm:block">
            <h4 className="font-display text-lg font-semibold text-spruce mb-2">Method</h4>
            <ol className="space-y-3 text-sm text-moss leading-snug">
              {recipe.steps.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="font-display italic text-xl leading-none text-spruce/40 w-4 shrink-0">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {children}
      </motion.article>
    </>
  );
}

export const BANANA_BREAD: RecipeCard = {
  title: ['Brown Butter', 'Banana Bread'],
  stats: [['Prep', '15 min'], ['Bake', '1 hr'], ['Serves', '8']],
  ingredients: [
    ['115 g', 'butter, browned'],
    ['3', 'very ripe bananas'],
    ['150 g', 'brown sugar'],
    ['2', 'eggs'],
    ['1 tsp', 'vanilla'],
    ['190 g', 'flour'],
    ['1 tsp', 'baking soda'],
  ],
  steps: [
    'Brown the butter until it smells nutty. Let it cool a little.',
    'Mash the bananas. Whisk in the butter, sugar, eggs and vanilla.',
    'Fold in the flour and soda. Stop as soon as it comes together.',
    'Bake at 175°C for 55 to 60 minutes.',
  ],
};

/** For the crash pages. */
export const BURNT_PAGE: RecipeCard = {
  title: ['Burnt Page'],
  stats: [['Prep', '1 click'], ['Bake', 'Too long'], ['Serves', 'No one']],
  ingredients: [['1', 'page'], ['1', 'bug, ours'], ['1', 'smoke alarm']],
  steps: ['Open a window.', 'Try again. It often works the second time.'],
};
