'use client'

import Image from 'next/image';
import { motion } from 'framer-motion';

const steps = [
  { title: 'You share it.', body: 'Send it to a friend on Syft, or share a link with anyone.' },
  { title: 'They save it.', body: 'One tap puts it in their own cookbook. No copying and pasting.' },
  { title: 'They keep it.', body: 'The copy is theirs, even if you delete yours.' },
];

export default function ShareChapter() {
  return (
    <section className="relative bg-spruce text-white overflow-hidden">
      <div className="relative container mx-auto max-w-7xl px-6 py-24 lg:py-32 grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-5"
        >
          <h2 className="font-display font-semibold text-white text-[clamp(2.4rem,4.6vw,4rem)] leading-[1] tracking-[-0.03em] mb-6">
            Good recipes get passed around.
          </h2>
          <p className="text-lg text-white/65 leading-relaxed max-w-md mb-8">
            Found a keeper? Share it in seconds. Your friends get the whole recipe, ready to cook, and you can browse each other&apos;s cookbooks for ideas.
          </p>

          <dl className="max-w-md mb-10 border-t border-white/15">
            {steps.map((s) => (
              <div key={s.title} className="border-b border-white/15 py-4 sm:grid sm:grid-cols-[8.5rem_1fr] sm:gap-4">
                <dt className="font-display font-semibold text-xl text-white">{s.title}</dt>
                <dd className="mt-1 sm:mt-0 text-white/65 leading-relaxed">{s.body}</dd>
              </div>
            ))}
          </dl>

          {/* Mock notification */}
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="max-w-sm flex items-center gap-4 rounded-2xl bg-pistachio/[0.06] border border-white/10 backdrop-blur-sm p-4"
            aria-hidden="true"
          >
            <span className="w-11 h-11 shrink-0 rounded-full bg-pistachio/90 text-spruce font-display font-bold text-lg flex items-center justify-center">A</span>
            <div className="text-sm leading-snug">
              <p className="text-white"><span className="font-bold">Arthur</span> sent you a recipe</p>
              <p className="text-white/55 font-display italic text-base">Miso Butter Corn</p>
            </div>
            <span className="ml-auto text-xs font-bold text-lemon">Saved</span>
          </motion.div>

          <p className="mt-6 text-sm text-white/45">You need Syft Pro to add friends and share. Opening and saving a shared link is free.</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.15 }}
          className="lg:col-span-7 flex justify-center lg:justify-end"
        >
          <Image
            src="/images/branding/ollie_arthur.png"
            alt="Ollie and Arthur, the Syft corgis, sitting together"
            width={1006}
            height={728}
            sizes="(min-width: 1024px) 640px, 90vw"
            className="w-full max-w-[640px] h-auto"
          />
        </motion.div>
      </div>
    </section>
  );
}
