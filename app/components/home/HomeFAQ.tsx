'use client'

import Link from 'next/link';
import { motion } from 'framer-motion';
import FaqList from '@/app/components/editorial/FaqList';

const faqs = [
  {
    q: 'How do I save a recipe from a website?',
    a: "On a computer, add our Save to Syft button to your bookmarks bar, then click it on a recipe page. Syft opens with the ingredients and steps filled in, ready to check and save. On your phone, copy the link and paste it into Syft. Some big sites, like Allrecipes, won't let us read their links. For those, copy the recipe and paste the text.",
  },
  {
    q: 'Can I save recipes from TikTok?',
    a: "Yes, if the recipe is written in the caption. Paste the TikTok link and we'll read it. We can't pull a recipe out of the video itself. For Instagram and other apps, copy the caption and paste that in.",
  },
  {
    q: "Why not just bookmark it?",
    a: "Bookmarks break when sites change, go down or get paywalled. Syft saves the actual recipe. It's yours, it's searchable, and there are no ads when you open it.",
  },
  {
    q: 'What happens when I share a recipe with a friend?',
    a: "They get a notification and can save it to their own cookbook. That copy is theirs to keep, even if you delete yours. You can also share a link that anyone can open, no account needed.",
  },
  {
    q: "What's the difference between Free and Pro?",
    a: 'Free gives you up to 15 recipes, with all the same ways to save and organize them. Pro removes the limit and adds friends, sending recipes and share links.',
  },
  {
    q: 'Do my friends need Pro too?',
    a: "To be friends on Syft, yes. If you send a request to someone on Free, it waits until they get Pro, then they can accept or decline. Anyone can open a link you share, though.",
  },
  {
    q: 'Who can see my recipes?',
    a: "Your friends on Syft, unless you say otherwise. Set a recipe to Just me and only you can see it, plus any friend you send it to. If you make a share link, anyone with the link can see that recipe until you turn it off.",
  },
  {
    q: 'Can I add my own recipes?',
    a: 'Yes. Type them in, paste the text, or snap a photo of a cookbook page or recipe card. Family recipes, your own originals, whatever you cook.',
  },
  {
    q: 'Does Syft work on my phone?',
    a: "Yes. Syft runs in any browser on any device, and you can add it to your home screen like an app. An Android app is being built now, and iPhone is planned after that.",
  },
  {
    q: 'Can I delete my account?',
    a: "Yes, any time, from Edit profile. Your recipes, photos and friends list are deleted straight away and any Pro plan is cancelled. Recipes your friends already saved stay with them.",
  },
];


export default function HomeFAQ() {
  return (
    <section className="paper-grain bg-mint">
      <div className="container mx-auto max-w-7xl px-6 py-24 lg:py-36 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-start">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-4 lg:sticky lg:top-28"
        >
          <h2 className="font-display font-semibold text-spruce text-[clamp(2.4rem,4.6vw,4rem)] leading-[1] tracking-[-0.03em] mb-6">
            Good questions.
          </h2>
          <p className="text-moss text-lg leading-relaxed mb-6">Something we missed?</p>
          <Link
            href="/contact"
            className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-[6px] hover:decoration-[3px]"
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
