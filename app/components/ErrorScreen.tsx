'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import Logo from '@/app/components/Logo';
import { ArrowIcon } from '@/app/components/editorial/ui';
import { Brushed, RecipePaper, type RecipeCard } from '@/app/components/editorial/paper';

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
});

const ART = {
  corgis: {
    src: '/images/branding/ollie_arthur.png', w: 1006, h: 728, alt: 'Ollie and Arthur, the Syft corgis',
    place: '-bottom-10 -right-3 w-[190px] sm:right-auto sm:-left-32 sm:w-[250px] lg:-left-36 lg:w-[290px]',
  },
  chef: {
    src: '/images/branding/chef_ollie.png', w: 776, h: 903, alt: 'Ollie, the Syft corgi, in a chef hat',
    place: '-bottom-12 -right-3 w-[120px] sm:right-auto sm:-left-32 sm:w-[160px] lg:-left-40 lg:w-[200px]',
  },
} as const;

const stamp =
  'group inline-flex items-center justify-between gap-4 rounded-full bg-garden text-white pl-7 pr-2 py-2 text-base font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 hover:bg-spruce hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';
const quiet =
  'inline-flex items-center justify-center rounded-full px-5 py-3.5 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-[6px] hover:decoration-[3px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';

type Action = { label: string } & ({ href: string } | { onClick: () => void });

function ActionEl({ action, primary }: { action: Action; primary?: boolean }) {
  const cls = primary ? stamp : quiet;
  const inner = (
    <>
      {action.label}
      {primary && (
        <span className="w-10 h-10 rounded-full bg-lemon text-spruce flex items-center justify-center transition-transform duration-300 group-hover:-rotate-45">
          <ArrowIcon className="w-5 h-5" />
        </span>
      )}
    </>
  );
  return 'href' in action ? (
    <Link href={action.href} className={cls}>{inner}</Link>
  ) : (
    <button type="button" onClick={action.onClick} className={cls}>{inner}</button>
  );
}

/**
 * Full-screen page for 404s and crashes, laid out like the home page's hero: the message and a
 * way out, beside a recipe card for what went wrong. Used by not-found, error and global-error.
 */
export default function ErrorScreen({
  title,
  brushed,
  body,
  recipe,
  primary,
  secondary,
  art = 'corgis',
  footnote,
}: {
  title: string;
  /** Second line of the headline, with the brush stroke under it. */
  brushed: string;
  body: string;
  /** Decoration only: anything people need to know goes in body. */
  recipe: RecipeCard;
  primary: Action;
  secondary?: Action;
  art?: keyof typeof ART;
  footnote?: React.ReactNode;
}) {
  const img = ART[art];

  return (
    <main className="paper-grain min-h-[100dvh] bg-pistachio overflow-hidden flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="container mx-auto max-w-7xl px-6 pt-5">
        <Link
          href="/"
          aria-label="Syft home"
          className="inline-block rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden"
        >
          <Logo className="h-[44px] w-auto" variant="green" />
        </Link>
      </div>

      <div className="flex-1 container mx-auto max-w-7xl px-6 pt-10 pb-24 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-10 items-center content-start lg:content-center">
        <div className="lg:col-span-6">
          <motion.h1
            {...rise(0.1)}
            className="font-display font-semibold text-spruce text-[clamp(2.9rem,6.4vw,5.6rem)] leading-[0.95] tracking-[-0.035em]"
          >
            {title}
            <br />
            <Brushed>{brushed}</Brushed>
          </motion.h1>
          <motion.p {...rise(0.2)} className="mt-7 text-moss text-lg lg:text-xl leading-relaxed max-w-[30rem]">
            {body}
          </motion.p>

          <motion.div {...rise(0.3)} className="mt-9 flex flex-wrap items-center gap-2">
            <ActionEl action={primary} primary />
            {secondary && <ActionEl action={secondary} />}
          </motion.div>

          {footnote && (
            <motion.div {...rise(0.4)} className="mt-8 text-sm text-moss">
              {footnote}
            </motion.div>
          )}
        </div>

        <div className="lg:col-span-6 sm:pl-16 lg:pl-0">
          <div className="relative mx-auto w-full max-w-[520px] lg:ml-auto lg:mr-0">
            <RecipePaper recipe={recipe}>
              {/* Room for the corgis to sit without covering the list */}
              <div className="h-24 sm:h-28" />
            </RecipePaper>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className={`absolute z-10 pointer-events-none ${img.place}`}
            >
              <Image
                src={img.src}
                alt={img.alt}
                width={img.w}
                height={img.h}
                priority
                sizes="290px"
                className="w-full h-auto drop-shadow-[0_18px_20px_rgba(var(--shadow-rgb),0.25)]"
              />
            </motion.div>
          </div>
        </div>
      </div>
    </main>
  );
}
