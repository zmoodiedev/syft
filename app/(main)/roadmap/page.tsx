'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';

type Item = { title: string; body: string };

// Being built right now.
const inProgress: Item[] = [
  {
    title: 'Android app',
    body: 'Syft on your phone, with a proper home screen icon. Share a recipe from any app and it lands in your cookbook.',
  },
];

// Coming after that.
const planned: Item[] = [
  {
    title: 'iPhone app',
    body: 'Everything the Android app does, on iOS.',
  },
  {
    title: 'Chrome extension',
    body: 'Save recipes from any website with a single click, without leaving the page.',
  },
  {
    title: 'Meal planning',
    body: 'Drop recipes onto a week and see what you’re cooking at a glance.',
  },
  {
    title: 'Grocery lists',
    body: 'Turn a meal plan into one shopping list, with matching ingredients added up.',
  },
  {
    title: 'Collections',
    body: 'Group recipes into sets, like weeknight dinners or holiday baking, and share a whole set with a friend.',
  },
  {
    title: 'Nutrition estimates',
    body: 'Rough calories and macros per serving, for those who want them.',
  },
];

const reveal = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6 },
};

function ItemList({ items, current }: { items: Item[]; current?: boolean }) {
  return (
    <ul className="lg:col-span-7 lg:col-start-6 border-t-2 border-spruce">
      {items.map((item, i) => (
        <motion.li
          key={item.title}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, delay: i * 0.1 }}
          className="border-b border-spruce/15 py-8 grid grid-cols-1 sm:grid-cols-[13rem_1fr] gap-3 sm:gap-8"
        >
          <h3 className="font-display text-2xl font-semibold text-spruce leading-tight flex items-start gap-3">
            {current && <span className="mt-2.5 w-2.5 h-2.5 shrink-0 rounded-full bg-garden" aria-hidden="true" />}
            {item.title}
          </h3>
          <p className="text-moss leading-relaxed">{item.body}</p>
        </motion.li>
      ))}
    </ul>
  );
}

export default function RoadmapPage() {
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
          What&apos;s cooking.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-4 lg:col-start-9 text-lg text-moss leading-relaxed"
        >
          Here&apos;s what&apos;s being built right now and what&apos;s coming next. One developer, so no dates. It&apos;ll ship when it&apos;s good.
        </motion.p>
      </div>

      {/* In progress */}
      <section className="bg-pistachio-soft border-y border-spruce/10">
        <div className="container mx-auto max-w-7xl px-6 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <motion.div {...reveal} className="lg:col-span-4 lg:sticky lg:top-28">
            <h2 className="font-display font-semibold text-spruce text-[clamp(2.2rem,4vw,3.25rem)] leading-[1] tracking-[-0.03em] text-balance">
              On the stove
            </h2>
            <p className="mt-4 text-moss leading-relaxed max-w-xs">Being built now.</p>
          </motion.div>
          <ItemList items={inProgress} current />
        </div>
      </section>

      {/* Planned */}
      <section className="container mx-auto max-w-7xl px-6 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <motion.div {...reveal} className="lg:col-span-4 lg:sticky lg:top-28">
          <h2 className="font-display font-semibold text-spruce text-[clamp(2.2rem,4vw,3.25rem)] leading-[1] tracking-[-0.03em] text-balance">
            On the list
          </h2>
          <p className="mt-4 text-moss leading-relaxed max-w-xs">Planned, in no promised order.</p>
        </motion.div>
        <ItemList items={planned} />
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
              Something you wish Syft did?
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
