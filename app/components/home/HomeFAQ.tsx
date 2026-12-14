'use client'

import Link from 'next/link';
import { motion } from 'framer-motion';
import FaqList from '@/app/components/editorial/FaqList';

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
    a: "Yes. Syft runs in any browser on any device, and you can add it to your home screen like an app. A dedicated mobile app is in the works.",
  },
];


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
          <h2 className="font-display font-semibold text-cast-iron text-[clamp(2.4rem,4.6vw,4rem)] leading-[1] tracking-[-0.03em] mb-6">
            Good questions.
          </h2>
          <p className="text-steel text-lg leading-relaxed mb-6">Something we missed?</p>
          <Link
            href="/contact"
            className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-[6px] hover:decoration-[3px]"
          >
            Ask us directly
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="lg:col-span-7 lg:col-start-6"
        >
          <FaqList items={faqs} />
        </motion.div>
      </div>
    </section>
  );
}
