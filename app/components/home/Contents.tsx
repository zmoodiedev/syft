'use client'

import { motion } from 'framer-motion';

const chapters = [
  {
    no: '01',
    title: 'Save',
    body: "Share directly from almost any recipe site. Snap a photo of a cookbook page. Or type in Grandma's card from the drawer.",
  },
  {
    no: '02',
    title: 'Organize',
    body: 'Your own categories. Cuisine, meal, "weeknight", whatever makes sense to you. Search finds it in seconds.',
  },
  {
    no: '03',
    title: 'Cook',
    body: 'A clean page with just the recipe. Your screen stays on, so no more tapping it with a floury knuckle.',
  },
  {
    no: '04',
    title: 'Share',
    body: "Send a recipe to a friend, or share a link with anyone. They can save it to their own cookbook and cook it tonight.",
    pro: true,
  },
];

export default function Contents() {
  return (
    <section className="paper-grain bg-mint">
      <div className="container mx-auto max-w-7xl px-6 py-24 lg:py-36">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-14 lg:mb-20 items-end"
        >
          <div className="lg:col-span-7">
            <h2 className="font-display font-semibold text-spruce text-[clamp(3rem,7vw,6rem)] leading-[0.9] tracking-[-0.04em]">
              Contents
            </h2>
          </div>
          <p className="lg:col-span-4 lg:col-start-9 text-lg text-moss leading-relaxed">
            Four things, done properly. That&apos;s the whole&nbsp;app.
          </p>
        </motion.div>

        <ol className="border-t-2 border-spruce">
          {chapters.map((c, i) => (
            <motion.li
              key={c.no}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              className="group relative border-b border-spruce/15 grid grid-cols-[auto_1fr] md:grid-cols-12 gap-x-6 gap-y-3 py-8 lg:py-10"
            >
              <span className="font-display italic text-garden text-2xl lg:text-3xl leading-none pt-2 md:col-span-1">
                {c.no}
              </span>

              <h3 className="md:col-span-5 font-display font-semibold text-spruce text-[clamp(2rem,4vw,3.25rem)] leading-none tracking-[-0.03em] transition-transform duration-500 ease-out group-hover:translate-x-2">
                {c.title}
              </h3>

              <p className="col-start-2 md:col-span-5 md:col-start-7 text-moss text-lg leading-relaxed md:pt-2">
                {c.body}
              </p>

              <div className="col-start-2 md:col-span-1 md:col-start-12 md:justify-self-end md:pt-3">
                {c.pro && (
                  <span className="inline-block rounded-full border border-garden/40 text-garden text-xs font-bold px-2.5 py-0.5">
                    Pro
                  </span>
                )}
              </div>

              <span
                className="absolute left-0 bottom-[-1px] h-[2px] w-full origin-left scale-x-0 bg-garden transition-transform duration-500 ease-out group-hover:scale-x-100"
                aria-hidden="true"
              />
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
