'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';

const principles = [
  {
    title: 'Ruthlessly clean',
    body: 'No ads. No sponsored content. No clutter before the recipe. Just the food you came for.',
  },
  {
    title: 'Made to be shared',
    body: "The best recipes come from other people. Send one to a friend and they can save it to their own cookbook, or share a link with anyone.",
  },
  {
    title: 'You choose who sees it',
    body: "Only your friends on Syft can see a new recipe, and you can set any recipe to Just me. There's no public feed, and no algorithm deciding what's visible.",
  },
  {
    title: 'Built with care',
    body: "Every feature exists because it makes cooking better, not because it drives engagement. No dark patterns, no infinite scroll, no hidden fees. There's no growth team optimizing for time-on-screen, just one person trying to build something worth using.",
  },
];

const reveal = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6 },
};

export default function WhoWeAre() {
  return (
    <div className="paper-grain bg-mint">

      {/* Header */}
      <div className="container mx-auto max-w-7xl px-6 pt-20 lg:pt-28 pb-20 lg:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-7 font-display font-semibold text-spruce text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.95] tracking-[-0.035em]"
        >
          Built out of
          <br />
          frustration.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-4 lg:col-start-9 text-lg text-moss leading-relaxed"
        >
          Syft started as a personal project. The question was simple: why is trying to use and save an online recipe so annoying?
        </motion.p>
      </div>

      {/* The story */}
      <section className="bg-pistachio-soft border-y border-spruce/10">
        <div className="container mx-auto max-w-7xl px-6 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <motion.h2
            {...reveal}
            className="lg:col-span-4 lg:sticky lg:top-28 font-display font-semibold text-spruce text-[clamp(2.2rem,4vw,3.25rem)] leading-[1] tracking-[-0.03em] text-balance"
          >
            You know the drill.
          </motion.h2>
          <motion.div
            {...reveal}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-7 lg:col-start-6 space-y-6 text-lg lg:text-xl text-moss leading-relaxed"
          >
            <p>
              You find a recipe, click the link, scroll past 800 words about someone&apos;s trip to Tuscany,
              dismiss the newsletter popup, and finally get to the ingredients. Then your phone locks and
              you start all over again.
            </p>
            <p>
              There are other recipe apps. Most are cluttered, slow, or gated behind prices that don&apos;t
              feel worth it. None of them felt right.
            </p>
            <p className="text-spruce">
              So we built Syft. One developer, one side project that got a bit out of hand, and a goal to
              make cooking from recipes actually pleasant.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Principles */}
      <section className="container mx-auto max-w-7xl px-6 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <motion.h2
          {...reveal}
          className="lg:col-span-4 font-display font-semibold text-spruce text-[clamp(2.2rem,4vw,3.25rem)] leading-[1] tracking-[-0.03em] text-balance"
        >
          What we stand for
        </motion.h2>
        <ul className="lg:col-span-7 lg:col-start-6 border-t-2 border-spruce">
          {principles.map((p, i) => (
            <motion.li
              key={p.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              className="border-b border-spruce/15 py-8 grid grid-cols-1 sm:grid-cols-[13rem_1fr] gap-3 sm:gap-8"
            >
              <h3 className="font-display text-2xl font-semibold text-spruce leading-tight">{p.title}</h3>
              <p className="text-moss leading-relaxed">{p.body}</p>
            </motion.li>
          ))}
        </ul>
      </section>

      {/* Sign-off */}
      <section className="container mx-auto max-w-7xl px-6 pb-24 lg:pb-32">
        <motion.div
          {...reveal}
          className="flex flex-col sm:flex-row items-center sm:items-end gap-8 sm:gap-12 border-t border-spruce/15 pt-12"
        >
          <Image
            src="/images/branding/chef_ollie.png"
            alt="Ollie, the Syft mascot, in a chef hat"
            width={776}
            height={903}
            sizes="160px"
            className="w-32 sm:w-40 h-auto shrink-0 drop-shadow-[0_14px_16px_rgba(var(--shadow-rgb),0.2)]"
          />
          <div className="text-center sm:text-left pb-2">
            <p className="font-display text-2xl lg:text-3xl font-semibold text-spruce leading-snug mb-4 max-w-xl text-balance">
              Ideas, bugs, or a recipe Syft couldn&apos;t read?
            </p>
            <Link href="/contact" className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-[6px] hover:decoration-[3px]">
              Tell us
            </Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
