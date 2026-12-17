'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { FiArrowLeft, FiArrowUpRight, FiCheck, FiShare2 } from 'react-icons/fi';

function Story({ children }: { children: ReactNode }) {
  return <p className="text-[0.72rem] leading-relaxed text-moss mb-3 last:mb-0">{children}</p>;
}

// A little "ad info" triangle and close button, like real display ads carry.
function AdCorner() {
  return (
    <span className="absolute top-1 right-1 flex items-center gap-1 text-[0.55rem] text-moss/70">
      <span className="w-3 h-3 rounded-sm bg-white/80 flex items-center justify-center font-bold">i</span>
      <span className="w-3 h-3 rounded-sm bg-white/80 flex items-center justify-center">✕</span>
    </span>
  );
}

const ingredients: [string, string][] = [
  ['115 g', 'butter, browned'],
  ['3', 'very ripe bananas'],
  ['150 g', 'brown sugar'],
  ['2', 'eggs'],
  ['1 tsp', 'vanilla'],
  ['190 g', 'flour'],
];

const steps = [
  'Brown the butter until it smells nutty. Let it cool a little.',
  'Mash the bananas. Whisk in the butter, sugar, eggs and vanilla.',
  'Fold in the flour. Stop as soon as it comes together.',
  'Bake at 175°C for 55 to 60 minutes.',
];

/** A miniature of the real recipe page (app/(main)/recipes/[slug]), at the frame's scale. */
function SyftRecipe() {
  return (
    <div className="@container h-full bg-mint overflow-hidden">
      <div className="px-5 sm:px-6 pt-4">
        <p className="inline-flex items-center gap-1 text-[0.65rem] font-bold text-moss">
          <FiArrowLeft className="w-3 h-3" /> My recipes
        </p>

        <div className="mt-3 flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="font-display font-semibold text-spruce text-[1.6rem] @md:text-[2rem] leading-[0.95] tracking-[-0.035em]">
              Brown Butter Banana Bread
            </p>
            <dl className="mt-3 grid grid-cols-3 border-t-2 border-spruce border-b border-b-spruce/15">
              {[['Prep', '15 min'], ['Bake', '1 hr'], ['Serves', '8']].map(([k, v], i) => (
                <div key={k} className={`py-1.5 ${i > 0 ? 'pl-2.5 border-l border-spruce/15' : ''}`}>
                  <dt className="text-[0.55rem] text-moss">{k}</dt>
                  <dd className="font-display text-sm font-semibold text-spruce leading-tight">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-spruce/20 px-2.5 py-1 text-[0.6rem] font-bold text-spruce">
                <FiShare2 className="w-2.5 h-2.5" /> Send to a friend
              </span>
              <span className="inline-flex items-center gap-0.5 text-[0.6rem] font-bold text-spruce underline decoration-garden decoration-[1.5px] underline-offset-2">
                Original on a-food-blog.com <FiArrowUpRight className="w-2.5 h-2.5" />
              </span>
            </div>
          </div>

          {/* Taped photo, same as the recipe page */}
          <div className="hidden @sm:block shrink-0 w-24 @md:w-32 relative rotate-[1.5deg] bg-white p-1.5 rounded-[4px] border border-spruce/10 shadow-[0_20px_40px_-20px_rgba(13,63,47,0.55)]">
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 -rotate-2 w-12 h-3 bg-pistachio border border-garden/20 z-10" />
            <div className="aspect-[4/5] rounded-[2px] bg-gradient-to-br from-butter via-pistachio-soft to-garden/30" />
          </div>
        </div>
      </div>

      <div className="mt-4 border-t-2 border-spruce px-5 sm:px-6 pt-4 grid grid-cols-1 @md:grid-cols-[0.95fr_1.05fr] gap-4">
        <div className="rounded-[6px] bg-pistachio-soft border border-spruce/10 p-3 self-start">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <p className="font-display font-semibold text-spruce text-base leading-none">Ingredients</p>
            <span className="flex items-center rounded-full bg-mint border border-spruce/10 p-0.5 text-[0.55rem] font-bold">
              {['½×', '1×', '2×'].map((s) => (
                <span key={s} className={`px-1.5 py-0.5 rounded-full ${s === '1×' ? 'bg-garden text-white' : 'text-moss'}`}>{s}</span>
              ))}
            </span>
          </div>
          <ul>
            {ingredients.map(([qty, item], i) => {
              const ticked = i < 2;
              return (
                <li key={item} className="flex items-center gap-2 py-1 border-b border-spruce/10 last:border-b-0 text-[0.65rem]">
                  <span className={`w-3 h-3 shrink-0 rounded-full border-[1.5px] flex items-center justify-center ${ticked ? 'bg-garden border-garden text-white' : 'border-spruce/25'}`}>
                    {ticked && <FiCheck className="w-2 h-2" strokeWidth={4} />}
                  </span>
                  <span className={ticked ? 'text-moss/60 line-through decoration-spruce/30' : 'text-spruce/85'}>
                    <span className={ticked ? '' : 'font-bold text-spruce'}>{qty}</span> {item}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="hidden @md:block min-w-0">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b-2 border-spruce">
            <p className="font-display font-semibold text-spruce text-base leading-none">Method</p>
            <span className="inline-flex items-center gap-1.5 text-[0.55rem] font-bold text-spruce">
              <span className="relative w-6 h-3.5 rounded-full bg-garden">
                <span className="absolute top-0.5 left-3 w-2.5 h-2.5 rounded-full bg-white" />
              </span>
              Keep screen on
            </span>
          </div>
          <ol>
            {steps.map((s, i) => (
              <li key={s} className="grid grid-cols-[1.4rem_1fr] gap-1 py-2 border-b border-spruce/10 last:border-b-0">
                <span className="font-display font-semibold text-lg leading-none text-garden tabular-nums">{i + 1}</span>
                <span className="text-[0.68rem] leading-snug text-spruce/90">{s}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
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
    const t = setTimeout(() => setClean(true), 4000);
    return () => clearTimeout(t);
  }, [inView]);

  return (
    <section className="bg-butter border-y border-spruce/10">
      <div className="container mx-auto max-w-7xl px-6 py-24 lg:py-36 grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-5"
        >
          <h2 className="font-display font-semibold text-spruce text-[clamp(2.4rem,4.6vw,4rem)] leading-[1] tracking-[-0.03em] mb-6">
            You came for the recipe.
          </h2>
          <p className="text-lg text-moss leading-relaxed max-w-md mb-4">
            Not the life story. Not the pop-up, the autoplay video, or the nine ads between you and the flour.
          </p>
          <p className="text-lg text-moss leading-relaxed max-w-md mb-10">
            Syft reads the page so you don&apos;t have to, and keeps only the part you were looking for.
          </p>

          <button
            onClick={() => setClean((c) => !c)}
            className="inline-flex items-center gap-3 text-sm font-bold text-spruce group"
            aria-pressed={clean}
          >
            <span className="relative w-11 h-6 rounded-full bg-spruce/15 transition-colors group-aria-pressed:bg-garden">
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
          <div className="rounded-2xl bg-white border border-spruce/10 shadow-[0_30px_70px_-30px_rgba(13,63,47,0.35)] overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-spruce/10 bg-mint">
              <span className="w-2.5 h-2.5 rounded-full bg-spruce/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-spruce/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-spruce/15" />
              <div className="ml-3 flex-1 min-w-0 h-6 rounded-md bg-white border border-spruce/10 px-3 flex items-center text-[0.7rem] text-moss/70 truncate">
                {clean ? 'syft.cooking/recipes/brown-butter-banana-bread' : 'a-food-blog.com/the-best-banana-bread-of-my-life'}
              </div>
            </div>

            <div className="relative h-[420px] sm:h-[440px] overflow-hidden p-5 sm:p-7">
              <AnimatePresence initial={false}>
                {!clean && (
                  <motion.div key="blog-header" {...collapse} className="overflow-hidden mb-4">
                    <div className="flex items-center justify-between border-b border-spruce/10 pb-2">
                      <span className="font-display italic font-semibold text-spruce text-sm">A Food Blog</span>
                      <span className="flex gap-3 text-[0.6rem] text-moss/80">
                        <span>Recipes</span><span>About Me</span><span>Shop</span><span>☰</span>
                      </span>
                    </div>
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="post-title" {...collapse} className="overflow-hidden mb-4">
                    <p className="font-display text-xl font-semibold text-spruce leading-tight mb-1.5">
                      The Best Banana Bread of My Life (Seriously!!)
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[0.6rem] text-moss/80">By Jenna · Updated March 14 · 47 comments</span>
                      <span className="shrink-0 text-[0.6rem] font-bold text-white bg-garden rounded px-2 py-1">Jump to Recipe ↓</span>
                    </div>
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="hero-img" {...collapse} className="overflow-hidden mb-4">
                    <div className="relative h-32 rounded-lg bg-gradient-to-br from-butter via-pistachio-soft to-garden/30">
                      <span className="absolute top-2 left-2 text-[0.6rem] font-bold text-white bg-paprika-deep rounded px-2 py-0.5">Save</span>
                      <span className="absolute bottom-2 right-2 text-[0.55rem] text-spruce/60">Photo: me, in my tiny kitchen</span>
                    </div>
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="story" {...collapse} className="overflow-hidden mb-4">
                    <Story>
                      The first time I made banana bread I was nine, standing on a wobbly step stool in my grandma&apos;s
                      kitchen. The windows were fogged up and the whole house smelled like cinnamon and burnt sugar.
                      (Spoiler: it was mostly burnt sugar.)
                    </Story>
                    <Story>
                      Fast forward twenty years, three apartments and one very questionable oven, and I think I&apos;ve
                      finally cracked it. But first, let&apos;s talk about bananas. Because not all bananas are created
                      equal, friends.
                    </Story>
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="ad" {...collapse} className="overflow-hidden mb-4">
                    <p className="text-center text-[0.5rem] uppercase tracking-widest text-moss/60 mb-1">Advertisement</p>
                    <div className="relative rounded-lg bg-lemon px-4 py-3 flex items-center gap-3">
                      <AdCorner />
                      <span className="shrink-0 w-12 h-12 rounded-full bg-paprika flex items-center justify-center text-white font-display font-bold text-lg">$3</span>
                      <div className="min-w-0">
                        <p className="text-[0.75rem] font-extrabold text-spruce leading-snug">
                          Chefs are FURIOUS about this $3 trick that keeps bananas yellow for 3 weeks
                        </p>
                        <p className="text-[0.6rem] text-spruce/70 mt-0.5">KitchenHacksDaily · Sponsored</p>
                      </div>
                      <span className="shrink-0 self-end text-[0.6rem] font-bold text-white bg-spruce rounded px-2 py-1">Learn more</span>
                    </div>
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="more-story" {...collapse} className="overflow-hidden mb-4">
                    <Story>
                      Now, you might be wondering, why brown butter? Great question! Last fall my husband and I took a
                      road trip up the coast, and at this little bakery near the ferry dock...
                    </Story>
                    <p className="font-display font-semibold text-spruce text-sm mb-1.5">Why you&apos;ll love this recipe</p>
                    <ul className="list-disc pl-4 text-[0.72rem] leading-relaxed text-moss">
                      <li>It&apos;s SO moist (sorry, I had to)</li>
                      <li>Uses pantry staples you already have</li>
                      <li>My kids ask for it every single weekend</li>
                    </ul>
                  </motion.div>
                )}
                {!clean && (
                  <motion.div key="video" {...collapse} className="overflow-hidden mb-4">
                    <div className="relative h-28 rounded-lg bg-spruce flex items-center justify-center">
                      <span className="absolute top-2 left-2 text-[0.55rem] font-bold text-spruce bg-lemon rounded px-1.5 py-0.5">Ad · 0:15</span>
                      <span className="absolute top-2 right-2 text-[0.55rem] text-white/70">🔇</span>
                      <span className="w-9 h-9 rounded-full bg-white/90 flex items-center justify-center">
                        <span className="ml-1 border-y-[6px] border-y-transparent border-l-[10px] border-l-spruce" />
                      </span>
                      <span className="absolute bottom-3 right-2 text-[0.6rem] text-white bg-spruce/80 border border-white/30 px-2 py-1">
                        Skip ad in 5
                      </span>
                      <span className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                        <span className="block h-full w-1/4 bg-lemon" />
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* The blog's own recipe card, way down the page */}
              <div className="rounded-lg border-2 border-spruce/15 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-base font-semibold text-spruce">Brown Butter Banana Bread</p>
                    <p className="text-[0.6rem] text-moss/80">★★★★★ 4.9 from 312 votes</p>
                  </div>
                  <span className="flex gap-1.5 text-[0.6rem] font-bold">
                    <span className="text-white bg-garden rounded px-2 py-1">Print</span>
                    <span className="text-white bg-paprika-deep rounded px-2 py-1">Pin</span>
                  </span>
                </div>
              </div>

              {/* Newsletter pop-up */}
              <AnimatePresence>
                {!clean && (
                  <motion.div
                    key="popup"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1, transition: { delay: 0.5 } }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.25 } }}
                    className="absolute inset-0 bg-spruce/25 flex items-center justify-center p-8"
                  >
                    <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-[260px] text-center relative">
                      <span className="absolute top-2 right-3 text-moss/60 text-sm">✕</span>
                      <p className="font-display text-lg leading-tight font-semibold text-spruce mb-1">Wait! Before you go...</p>
                      <p className="text-xs text-moss mb-4">Join 40,000 readers and get my FREE banana bread e-book.</p>
                      <div className="h-8 rounded-md border border-spruce/15 mb-2 px-3 flex items-center text-[0.65rem] text-moss/60">
                        Your email address
                      </div>
                      <div className="h-8 rounded-md bg-garden flex items-center justify-center text-[0.7rem] font-bold text-white mb-2">
                        Yes, send me recipes!
                      </div>
                      <p className="text-[0.6rem] text-moss/70 underline">No thanks, I don&apos;t like good food</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Sticky banner ad pinned to the bottom of the page */}
              <AnimatePresence>
                {!clean && (
                  <motion.div
                    key="anchor-ad"
                    initial={{ y: '100%' }}
                    animate={{ y: 0, transition: { delay: 0.9, duration: 0.4 } }}
                    exit={{ y: '100%', transition: { duration: 0.3 } }}
                    className="absolute inset-x-0 bottom-0"
                  >
                    <span className="absolute -top-4 right-3 h-4 px-2 rounded-t-md bg-white border border-b-0 border-spruce/15 text-[0.55rem] text-moss flex items-center">✕</span>
                    <div className="bg-white border-t border-spruce/15 shadow-[0_-6px_16px_-8px_rgba(13,63,47,0.25)] px-4 py-2.5 flex items-center gap-3">
                      <span className="shrink-0 w-9 h-9 rounded-md bg-butter flex items-center justify-center font-display font-bold text-paprika-deep text-sm">%</span>
                      <p className="flex-1 min-w-0 text-[0.68rem] text-spruce leading-snug">
                        <span className="font-bold">Mixing bowls 60% off.</span> Today only! Ends in 02:14:09
                      </p>
                      <span className="shrink-0 text-[0.6rem] font-bold text-white bg-paprika-deep rounded-full px-3 py-1">Shop now</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* The same recipe, saved in Syft */}
              <AnimatePresence>
                {clean && (
                  <motion.div
                    key="syft-page"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: 0.35, duration: 0.5, ease: [0.22, 1, 0.36, 1] } }}
                    exit={{ opacity: 0, transition: { duration: 0.25 } }}
                    className="absolute inset-0 z-10"
                  >
                    <SyftRecipe />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
