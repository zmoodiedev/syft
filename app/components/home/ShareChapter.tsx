'use client'

import Image from 'next/image';
import { motion } from 'framer-motion';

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
            Cooking&apos;s better with company.
          </h2>
          <p className="text-lg text-white/65 leading-relaxed max-w-md mb-10">
            Add friends on Syft and send a recipe straight into their collection. They get a notification and a recipe they can keep, not a link that breaks in a year.
          </p>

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

          <p className="mt-6 text-sm text-white/45">Friends and sharing are part of Syft Pro.</p>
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
