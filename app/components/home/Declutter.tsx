'use client'

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { RunningHead } from './ui';

function Lines({ count, widths = ['100%', '94%', '97%', '62%'] }: { count: number; widths?: string[] }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-2 rounded-full bg-cast-iron/10" style={{ width: widths[i % widths.length] }} />
      ))}
    </div>
  );
}

const collapse = {
  initial: { opacity: 1, height: 'auto' },
  exit: { opacity: 0, height: 0, marginBottom: 0, transition: { duration: 0.45, ease: [0.65, 0, 0.35, 1] as const } },
};

export default function Declutter() {
  const frameRef = useRef<HTMLDivElement>(null);
  const inView = useInView(frameRef, { once: true, amount: 0.5 });
  const [clean, setClean] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setClean(true), 1400);
    return () => clearTimeout(t);
  }, [inView]);

  return (
    <section className="bg-cream border-y border-cast-iron/10">
      <div className="container mx-auto max-w-7xl px-6 py-24 lg:py-36 grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-5"
        >
          <RunningHead label="The problem" className="mb-8 max-w-sm" />
          <h2 className="font-display font-semibold text-cast-iron text-[clamp(2.4rem,4.6vw,4rem)] leading-[1] tracking-[-0.03em] mb-6">
            You came for <em className="font-normal">the recipe.</em>
          </h2>
          <p className="text-lg text-steel leading-relaxed max-w-md mb-4">
            Not the life story. Not the pop-up, the autoplay video, or the nine ads between you and the flour.
          </p>
          <p className="text-lg text-steel leading-relaxed max-w-md mb-10">
            Syft reads the page so you don&apos;t have to, and keeps only the part you were looking for.
          </p>

          <button
            onClick={() => setClean((c) => !c)}
            className="inline-flex items-center gap-3 text-sm font-extrabold uppercase tracking-[0.18em] text-cast-iron group"
            aria-pressed={clean}
          >
            <span className="relative w-11 h-6 rounded-full bg-cast-iron/15 transition-colors group-aria-pressed:bg-light-green">
              <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform duration-300 ${clean ? 'translate-x-5' : ''}`} />
            </span>
            {clean ? 'Show the original' : 'Syft it'}
          </button>
        </motion.div>

        {/* Browser frame */}
        <motion.div
          ref={frameRef}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="lg:col-span-6 lg:col-start-7"
          aria-hidden="true"
        >
          <div className="rounded-2xl bg-white border border-cast-iron/10 shadow-[0_30px_70px_-30px_rgba(44,26,14,0.35)] overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-cast-iron/10 bg-eggshell">
              <span className="w-2.5 h-2.5 rounded-full bg-cast-iron/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-cast-iron/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-cast-iron/15" />
              <div className="ml-3 flex-1 min-w-0 h-6 rounded-md bg-white border border-cast-iron/10 px-3 flex items-center text-[0.7rem] text-steel/70 truncate">
                {clean ? 'syft.cooking/recipes/brown-butter-banana-bread' : 'a-food-blog.com/the-best-banana-bread-of-my-life'}
              </div>
            </div>

            <div className="relative h-[420px] sm:h-[440px] overflow-hidden p-5 sm:p-7">
              <AnimatePresence initial={false}>
                {!clean && (
                  <motion.div key="hero-img" {...collapse} className="overflow-hidden mb-5">
                    <div className="h-36 rounded-lg bg-gradient-to-br from-tomato/30 via-cream to-light-green/25" />
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="story" {...collapse} className="overflow-hidden mb-5">
                    <div className="h-3 w-3/4 rounded-full bg-cast-iron/20 mb-4" />
                    <Lines count={7} />
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="ad" {...collapse} className="overflow-hidden mb-5">
                    <div className="h-24 rounded-lg border-2 border-dashed border-cast-iron/15 flex items-center justify-center text-[0.65rem] font-bold uppercase tracking-[0.25em] text-cast-iron/30">
                      Advertisement
                    </div>
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="more-story" {...collapse} className="overflow-hidden mb-5">
                    <Lines count={6} />
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="video" {...collapse} className="overflow-hidden mb-5">
                    <div className="h-32 rounded-lg bg-cast-iron/80 flex items-center justify-center">
                      <span className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                        <span className="ml-1 border-y-[7px] border-y-transparent border-l-[11px] border-l-cast-iron" />
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* The part you actually wanted */}
              <motion.div
                layout
                transition={{ layout: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } }}
                className={`rounded-xl transition-colors duration-500 ${clean ? 'bg-eggshell ring-1 ring-light-green/30 p-5 sm:p-6' : 'p-0'}`}
              >
                <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.2em] text-tomato mb-2">Recipe</p>
                <p className="font-display text-2xl font-semibold text-cast-iron mb-1">Brown Butter Banana Bread</p>
                <p className="text-xs text-steel/80 mb-4">Serves 8 · 1 hr 15 min · Baking</p>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-steel">
                  {['115 g butter', '3 bananas', '150 g brown sugar', '2 eggs', '1 tsp vanilla', '190 g flour'].map((i) => (
                    <span key={i} className="border-b border-dotted border-cast-iron/15 pb-1">{i}</span>
                  ))}
                </div>
                <div className="mt-5 space-y-2.5">
                  {['Brown the butter. Let it cool.', 'Mash the bananas, whisk in the wet.', 'Fold in the dry. Stop early.', 'Bake 55 to 60 minutes.'].map((s, i) => (
                    <p key={s} className="flex gap-3 text-sm text-steel">
                      <span className="font-display italic text-cast-iron/40">{i + 1}</span>{s}
                    </p>
                  ))}
                </div>
              </motion.div>

              {/* Newsletter pop-up */}
              <AnimatePresence>
                {!clean && (
                  <motion.div
                    key="popup"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1, transition: { delay: 0.5 } }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.25 } }}
                    className="absolute inset-0 bg-cast-iron/25 flex items-center justify-center p-8"
                  >
                    <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-[260px] text-center relative">
                      <span className="absolute top-2 right-3 text-steel/60 text-sm">✕</span>
                      <p className="font-display text-lg font-semibold text-cast-iron mb-1">Wait! Before you go...</p>
                      <p className="text-xs text-steel mb-4">Join 40,000 readers for weekly recipes.</p>
                      <div className="h-8 rounded-md border border-cast-iron/15 mb-2" />
                      <div className="h-8 rounded-md bg-tomato/80" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {!clean && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white to-transparent" />
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
