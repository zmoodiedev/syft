'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** Long-form reading layout shared by the terms, privacy and cookie pages. */
export default function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro?: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <div className="bg-eggshell min-h-screen">
      <div className="container mx-auto max-w-6xl px-6 pt-12 sm:pt-16 pb-24">
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="border-b-2 border-cast-iron pb-8"
        >
          <h1 className="font-display font-semibold text-cast-iron text-[2.75rem] sm:text-[4.5rem] leading-[0.95] tracking-[-0.04em] text-balance">
            {title}
          </h1>
          <p className="mt-4 text-steel">Last updated {updated}</p>
          {intro && <div className="mt-5 max-w-2xl text-lg text-cast-iron leading-relaxed">{intro}</div>}
        </motion.header>

        <div className="mt-10 lg:grid lg:grid-cols-12 lg:gap-10">
          <nav aria-label="On this page" className="hidden lg:block lg:col-span-3">
            <div className="sticky top-28">
              <p className="font-bold text-cast-iron">On this page</p>
              <ul className="mt-3 space-y-2 border-l-2 border-cast-iron/10">
                {sections.map(s => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="-ml-0.5 block border-l-2 border-transparent pl-4 text-sm text-steel transition-colors hover:border-tomato hover:text-cast-iron">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className="lg:col-span-8 lg:col-start-5 max-w-2xl">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className={`scroll-mt-28 ${i > 0 ? 'mt-10 border-t border-cast-iron/15 pt-10' : ''}`}>
                <h2 id={`${s.id}-title`} className="font-display font-semibold text-cast-iron text-[1.625rem] leading-tight tracking-[-0.02em]">
                  {s.title}
                </h2>
                <div className="legal-prose mt-4 space-y-4 text-steel leading-relaxed text-[1.0625rem]">{s.body}</div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
