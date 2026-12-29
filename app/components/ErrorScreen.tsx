'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import Logo from '@/app/components/Logo';
import { ArrowIcon } from '@/app/components/editorial/ui';

const ease = [0.22, 1, 0.36, 1] as const;
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay, ease },
});

const ART = {
  corgis: { src: '/images/branding/ollie_arthur.png', w: 1006, h: 728, alt: 'Ollie and Arthur, the Syft corgis' },
  chef: { src: '/images/branding/chef_ollie.png', w: 776, h: 903, alt: 'Ollie, the Syft corgi, in a chef hat' },
} as const;

const stamp =
  'group inline-flex items-center justify-between gap-4 rounded-full bg-garden text-white pl-7 pr-2 py-2 text-base font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-all duration-300 hover:bg-spruce hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';
const quiet =
  'inline-flex items-center justify-center rounded-full px-5 py-3.5 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-[6px] hover:decoration-[3px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden';

function Stamp() {
  return (
    <span className="w-10 h-10 rounded-full bg-lemon text-spruce flex items-center justify-center transition-transform duration-300 group-hover:-rotate-45">
      <ArrowIcon className="w-5 h-5" />
    </span>
  );
}

type Action = { label: string } & ({ href: string } | { onClick: () => void });

function ActionEl({ action, primary }: { action: Action; primary?: boolean }) {
  const cls = primary ? stamp : quiet;
  const inner = (
    <>
      {action.label}
      {primary && <Stamp />}
    </>
  );
  return 'href' in action ? (
    <Link href={action.href} className={cls}>{inner}</Link>
  ) : (
    <button type="button" onClick={action.onClick} className={cls}>{inner}</button>
  );
}

/**
 * Full-screen page for 404s and crashes: a Garden cover with a Lemon sun and the corgis,
 * then the message and a way out. Used by not-found, error and global-error.
 */
export default function ErrorScreen({
  code,
  title,
  body,
  primary,
  secondary,
  art = 'corgis',
  footnote,
}: {
  /** Big number painted behind the sun, e.g. "404". */
  code?: string;
  title: string;
  body: string;
  primary: Action;
  secondary?: Action;
  art?: keyof typeof ART;
  footnote?: React.ReactNode;
}) {
  const img = ART[art];

  return (
    <main className="min-h-[100dvh] bg-mint flex items-center pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-16 items-center">
        {/* Cover */}
        <motion.section
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease }}
          className="relative h-[min(44dvh,30rem)] lg:h-[34rem] rounded-[2rem] bg-garden overflow-hidden"
        >
          <Link
            href="/"
            className="absolute top-5 left-6 z-20 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lemon"
          >
            <Logo className="h-9 w-auto" variant="reversed" />
          </Link>

          {code && (
            <motion.p
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15, ease }}
              aria-hidden="true"
              className="absolute inset-x-0 top-[12%] text-center font-display font-semibold text-pistachio leading-none tracking-[-0.05em] text-[clamp(7rem,22vw,13rem)] select-none"
            >
              {code}
            </motion.p>
          )}

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease }}
            className="absolute left-1/2 -translate-x-1/2 bottom-[-38%] h-[88%] aspect-square rounded-full bg-lemon"
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease }}
            className="absolute inset-x-0 bottom-0 flex justify-center px-6"
          >
            <Image
              src={img.src}
              alt={img.alt}
              width={img.w}
              height={img.h}
              priority
              sizes="(max-width: 1024px) 80vw, 420px"
              className={`w-auto object-contain object-bottom drop-shadow-[0_14px_16px_rgba(var(--shadow-rgb),0.25)] ${
                art === 'chef' ? 'h-[56%] max-h-[20rem]' : 'h-[54%] max-h-[19rem]'
              }`}
            />
          </motion.div>
        </motion.section>

        {/* Message */}
        <div className="px-3 sm:px-2 lg:px-0 pb-4">
          <motion.h1
            {...rise(0.35)}
            className="font-display font-semibold text-spruce text-[clamp(2.2rem,5vw,3.75rem)] leading-[1] tracking-[-0.03em] text-balance"
          >
            {title}
          </motion.h1>
          <motion.p {...rise(0.42)} className="mt-4 text-moss text-lg leading-relaxed max-w-md">
            {body}
          </motion.p>

          <motion.div {...rise(0.5)} className="mt-8 flex flex-wrap items-center gap-2">
            <ActionEl action={primary} primary />
            {secondary && <ActionEl action={secondary} />}
          </motion.div>

          {footnote && (
            <motion.div {...rise(0.58)} className="mt-8 text-sm text-moss">
              {footnote}
            </motion.div>
          )}
        </div>
      </div>
    </main>
  );
}
