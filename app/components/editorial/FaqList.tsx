'use client'

import { useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export interface Faq {
  q: string;
  a: string;
}

function Item({ q, a, id }: Faq & { id: string }) {
  const [open, setOpen] = useState(false);

  return (
    <li className="border-b border-cast-iron/15">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        className="w-full flex items-baseline gap-5 py-6 text-left group"
      >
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
            <p className="pr-8 pb-7 text-steel leading-relaxed max-w-2xl">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** Editorial accordion: hairline-ruled questions in Fraunces, plus/minus toggle. */
export default function FaqList({ items, className = '' }: { items: Faq[]; className?: string }) {
  const base = useId();
  return (
    <ol className={`border-t-2 border-cast-iron ${className}`}>
      {items.map((f, i) => (
        <Item key={f.q} q={f.q} a={f.a} id={`${base}-${i}`} />
      ))}
    </ol>
  );
}
