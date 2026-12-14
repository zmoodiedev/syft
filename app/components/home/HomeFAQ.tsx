'use client'

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { RunningHead } from './ui';

const faqs = [
  {
    q: 'How do I save a recipe from a website?',
    a: "Copy the link from any recipe site and paste it into Syft. Unless the site blocks it, we pull the ingredients, steps and details automatically. If the site goes down or moves behind a paywall later, you still have it.",
  },
  {
    q: "Why not just bookmark it?",
    a: "Bookmarks break when sites change, go down or get paywalled. Syft saves the actual recipe. It's yours, it's searchable, and there are no ads when you open it.",
  },
  {
    q: 'What happens when I share a recipe with a friend?',
    a: "It lands straight in their Syft collection. They get a notification and the recipe is theirs to keep, cook and organize. No links, no copy-pasting.",
  },
  {
    q: "What's the difference between Free and Pro?",
    a: 'Free gives you up to 15 recipes with full saving and organizing. Pro removes the limit, unlocks friends, and lets you share recipes into other people\'s collections.',
  },
  {
    q: 'Can I add my own recipes?',
    a: 'Yes. Type them in from scratch, or snap a photo of a cookbook page or recipe card. Family recipes, your own originals, whatever you cook.',
  },
  {
    q: 'Does Syft work on my phone?',
    a: "Yes. Syft runs in any browser on any device, and you can add it to your home screen like an app. A dedicated mobile app is on the roadmap.",
  },
];

function Item({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(false);
  const id = `faq-${index}`;

  return (
    <li className="border-b border-cast-iron/15">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        className="w-full flex items-baseline gap-5 py-6 text-left group"
      >
        <span className="font-display italic text-tomato text-lg w-7 shrink-0">{String(index + 1).padStart(2, '0')}</span>
        <span className="flex-1 font-display text-xl lg:text-2xl font-medium text-cast-iron leading-snug group-hover:text-green transition-colors">
          {q}
        </span>
        <span className="relative w-4 h-4 shrink-0 self-center" aria-hidden="true">
          <span className="absolute top-1/2 left-0 w-4 h-[2px] -translate-y-1/2 bg-cast-iron rounded" />
          <span className={`absolute left-1/2 top-0 h-4 w-[2px] -translate-x-1/2 bg-cast-iron rounded transition-transform duration-300 ${open ? 'scale-y-0' : ''}`} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="pl-12 pr-8 pb-7 text-steel leading-relaxed max-w-2xl">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export default function HomeFAQ() {
  return (
    <section className="paper-grain bg-eggshell">
      <div className="container mx-auto max-w-7xl px-6 py-24 lg:py-36 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-start">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-4 lg:sticky lg:top-28"
        >
          <RunningHead label="Questions" className="mb-8" />
          <h2 className="font-display font-semibold text-cast-iron text-[clamp(2.4rem,4.6vw,4rem)] leading-[1] tracking-[-0.03em] mb-6">
            Good <em className="font-normal">questions.</em>
          </h2>
          <p className="text-steel text-lg leading-relaxed mb-6">Something we missed?</p>
          <Link
            href="/contact"
            className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-[6px] hover:decoration-[3px]"
          >
            Ask us directly
          </Link>
        </motion.div>

        <motion.ol
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-7 lg:col-start-6 border-t-2 border-cast-iron"
        >
          {faqs.map((f, i) => (
            <Item key={f.q} q={f.q} a={f.a} index={i} />
          ))}
        </motion.ol>
      </div>
    </section>
  );
}
