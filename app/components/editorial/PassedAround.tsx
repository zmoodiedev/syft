'use client';

import { motion } from 'framer-motion';

const ease = [0.22, 1, 0.36, 1] as const;

type Slip = {
  from: string;
  title: string;
  meta: string;
  ingredients: [quantity: string, item: string][];
};

const SLIPS = {
  soup: {
    from: 'Priya',
    title: 'Lemony Lentil Soup',
    meta: '40 min, serves 4',
    ingredients: [['1 cup', 'red lentils'], ['1', 'onion, chopped'], ['2 tsp', 'cumin'], ['1', 'lemon, juiced']],
  },
  corn: {
    from: 'Arthur',
    title: 'Miso Butter Corn',
    meta: '15 min, serves 4',
    ingredients: [['4', 'ears of corn'], ['3 tbsp', 'soft butter'], ['1 tbsp', 'white miso'], ['1', 'lime']],
  },
  biscuits: {
    from: 'Grandma',
    title: 'Buttermilk Biscuits',
    meta: '30 min, makes 8',
    ingredients: [['2 cups', 'flour'], ['1 tbsp', 'baking powder'], ['6 tbsp', 'cold butter'], ['¾ cup', 'buttermilk']],
  },
  chicken: {
    from: 'Marcus',
    title: 'Sunday Roast Chicken',
    meta: '1 hr 30, serves 6',
    ingredients: [['1', 'whole chicken'], ['1', 'lemon, halved'], ['6', 'garlic cloves'], ['4', 'thyme sprigs']],
  },
} satisfies Record<string, Slip>;

const PAPER = {
  white: 'bg-white',
  sand: 'bg-butter',
  cream: 'bg-mint',
} as const;

function SlipCard({ slip, paper = 'white' }: { slip: Slip; paper?: keyof typeof PAPER }) {
  return (
    <div className={`${PAPER[paper]} rounded-[6px] border border-spruce/10 shadow-[0_24px_44px_-22px_rgba(var(--shadow-rgb),0.5)] px-6 py-6`}>
      <p className="flex items-center gap-2 text-sm text-moss">
        <span className="w-7 h-7 rounded-full bg-garden text-white font-display font-semibold flex items-center justify-center">{slip.from[0]}</span>
        From {slip.from}
      </p>
      <p className="mt-3 font-display font-semibold text-spruce text-[1.6rem] leading-[1.02] tracking-[-0.025em]">{slip.title}</p>
      <p className="mt-2 text-sm text-moss">{slip.meta}</p>
      <ul className="mt-3 border-t border-spruce/15 pt-3 space-y-1.5 text-sm">
        {slip.ingredients.map(([qty, item]) => (
          <li key={item} className="flex gap-2 border-b border-dotted border-spruce/20 pb-1.5">
            <span className="w-14 shrink-0 font-bold text-spruce">{qty}</span>
            <span className="text-moss">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Leaves up a curved stem: [x, y, angle, size], bottom to top.
const LEAVES: [number, number, number, number][] = [
  [58, 232, -62, 1], [62, 214, 58, 1],
  [57, 186, -58, 0.98], [60, 166, 54, 0.96],
  [55, 138, -54, 0.88], [57, 118, 50, 0.84],
  [52, 92, -48, 0.72], [53, 74, 44, 0.66],
  [48, 50, -4, 0.7],
];

/** A cut-paper sage sprig. */
export function Sprig({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 290" className={className} aria-hidden="true">
      <path d="M62 286C64 220 60 130 48 48" fill="none" stroke="var(--color-garden)" strokeWidth="3" strokeLinecap="round" />
      {LEAVES.map(([x, y, angle, size], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
          <path d="M0 0C-15-12-15-38 0-56C15-38 15-12 0 0Z" fill={i % 3 === 1 ? 'var(--color-moss)' : 'var(--color-garden)'} />
          <path d="M0-4V-46" stroke="var(--color-pistachio)" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        </g>
      ))}
    </svg>
  );
}

type Piece = { place: string; rotate: number } & (
  | { slip: keyof typeof SLIPS; paper?: keyof typeof PAPER }
  | { sprig: true }
);

// Earlier pieces sit underneath later ones. "wide" is a full-width band with a note in the
// middle; "tall" is the panel beside the login and signup forms.
const LAYOUTS: Record<'wide' | 'tall', Piece[]> = {
  wide: [
    { sprig: true, place: 'w-24 lg:w-32 -left-4 top-6 md:left-40 md:top-4 xl:left-[calc(3%+15.5rem)]', rotate: -24 },
    { slip: 'biscuits', paper: 'sand', place: 'w-60 lg:w-72 hidden md:block -left-16 xl:left-[3%] top-5', rotate: -9 },
    { slip: 'soup', place: 'w-60 lg:w-72 -left-28 -bottom-44 md:-left-6 md:-bottom-32 xl:left-[10%]', rotate: 7 },
    { sprig: true, place: 'w-24 lg:w-32 -right-4 bottom-4 md:right-48 md:-bottom-10 xl:right-[calc(9%+14.5rem)]', rotate: 158 },
    { slip: 'chicken', paper: 'cream', place: 'w-60 lg:w-72 hidden md:block -right-6 xl:right-[9%] -bottom-24', rotate: -6 },
    { slip: 'corn', place: 'w-60 lg:w-72 -right-28 -top-48 md:-right-14 md:top-2 xl:right-[2%]', rotate: 8 },
  ],
  tall: [
    { sprig: true, place: 'w-32 right-32 xl:right-52 -top-6', rotate: 196 },
    { slip: 'corn', place: 'w-72 -right-10 top-4', rotate: 7 },
    { sprig: true, place: 'w-32 left-[42%] -bottom-6', rotate: 14 },
    { slip: 'biscuits', paper: 'sand', place: 'w-72 -left-12 -bottom-16', rotate: -7 },
    { slip: 'soup', place: 'w-72 -right-14 -bottom-28', rotate: 6 },
  ],
};

/** Recipes from friends, scattered on the table. Decoration behind a note, so it's hidden from screen readers. */
export default function PassedAround({ layout }: { layout: 'wide' | 'tall' }) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
      {LAYOUTS[layout].map((piece, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 24, rotate: 0 }}
          whileInView={{ opacity: 1, y: 0, rotate: piece.rotate }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.1 + i * 0.07, ease }}
          className={`absolute ${piece.place}`}
        >
          {'slip' in piece ? <SlipCard slip={SLIPS[piece.slip]} paper={piece.paper} /> : <Sprig className="w-full h-auto" />}
        </motion.div>
      ))}
    </div>
  );
}
