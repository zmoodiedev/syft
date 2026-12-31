'use client';

import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';

/** Pages that still have nothing to show. While there are any, the opening screen stays up. */
let holds = 0;
const listeners = new Set<() => void>();
const change = (by: number) => { holds += by; listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/**
 * Render this in place of a blank page while deciding what to show, such as on the way from the
 * start screen to the cookbook. It keeps the one opening screen up, so the drawing never restarts.
 */
export function HoldOpeningScreen() {
  // Before the browser paints, so the page underneath never flashes.
  useLayoutEffect(() => { change(1); return () => change(-1); }, []);
  return null;
}

const FADE_MS = 250;

/**
 * What people see from the first moment until there's a page: a sieve catches the pop-ups and
 * ads, and a clean recipe writes itself on the card below. It's in the HTML the server sends and
 * moves with CSS alone (globals.css), so it shows before any of our code has loaded.
 */
export default function OpeningScreen({ loading }: { loading: boolean }) {
  const held = useSyncExternalStore(subscribe, () => holds > 0, () => false);
  const busy = loading || held;
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setGone(!busy), busy ? 0 : FADE_MS);
    return () => clearTimeout(timer);
  }, [busy]);

  if (gone && !busy) return null;

  return (
    <div
      role="status"
      aria-hidden={busy ? undefined : true}
      className={`fixed inset-0 z-[400] flex flex-col items-center justify-center bg-mint px-6 text-center transition-opacity ${busy ? '' : 'opacity-0 pointer-events-none'}`}
      style={{ transitionDuration: `${FADE_MS}ms` }}
    >
      <div className="opening-in flex flex-col items-center">
        <Sifting />
        <p className="mt-5 font-display font-semibold text-spruce text-2xl leading-tight tracking-[-0.02em]">Sifting out the clutter.</p>
      </div>
      {/* Plain HTML, so it works even if our code never arrives. */}
      <p className="opening-slow absolute inset-x-6 bottom-[max(2.5rem,env(safe-area-inset-bottom))] text-moss">
        Still going. Your connection might be slow.{' '}
        <a href="" className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">Try again</a>
      </p>
    </div>
  );
}

/** Herbs and spice on their way down: x, size, and when each falls in the loop. */
const SPECKS = [
  [92, 2.6, 0], [106, 2, 0.5], [118, 3, 0.2], [131, 2.2, 0.75], [145, 2.7, 0.35], [99, 2.1, 0.95],
  [125, 2.4, 1.05], [139, 2, 0.1], [112, 2.5, 0.65], [150, 2, 0.85],
] as const;
const SPECK_COLORS = ['var(--color-garden)', 'var(--color-lemon)', 'var(--color-moss)'];

/** The recipe's lines: y, width, thickness. The first is its title. */
const LINES = [[150, 58, 7], [167, 84, 3.5], [178, 70, 3.5], [189, 78, 3.5], [200, 48, 3.5]] as const;

function Sifting() {
  return (
    <svg viewBox="0 0 240 230" className="w-60 h-auto overflow-visible" fill="none" aria-hidden="true">
      <defs>
        <clipPath id="opening-bowl"><path d="M79 66H161C161 92 143 104 120 104S79 92 79 66Z" /></clipPath>
      </defs>

      {/* The card, on a stack like the one on the home page */}
      <g stroke="var(--color-spruce)" strokeOpacity="0.1">
        <rect x="62" y="134" width="116" height="84" rx="4" fill="var(--color-lemon)" transform="rotate(-5 120 176)" />
        <rect x="62" y="134" width="116" height="84" rx="4" fill="var(--color-pistachio)" transform="rotate(4 120 176)" />
        <rect x="62" y="134" width="116" height="84" rx="4" fill="#fff" transform="rotate(-1 120 176)" />
      </g>
      <g className="opening-recipe" transform="rotate(-1 120 176)">
        {LINES.map(([y, w, h], i) => (
          <rect key={y} className="opening-line" x="77" y={y} width={w} height={h} rx={h / 2} fill={i === 0 ? 'var(--color-garden)' : 'var(--color-pistachio)'} />
        ))}
      </g>

      {SPECKS.map(([x, r, delay], i) => (
        <ellipse key={i} className="opening-speck" cx={x} cy="108" rx={r} ry={r * (i % 2 ? 1 : 0.6)} fill={SPECK_COLORS[i % 3]} style={{ animationDelay: `${delay}s` }} />
      ))}

      <g className="opening-sieve">
        {/* The clutter that doesn't get through: a pop-up, an ad and a video */}
        <g stroke="var(--color-spruce)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <g className="opening-clutter" transform="rotate(-10 101 44)">
            <rect x="84" y="28" width="34" height="38" rx="3" fill="#fff" />
            <path d="M84 37H118M108.5 31L112.5 34.5M112.5 31L108.5 34.5M91 45H111M91 51H105" />
          </g>
          <g className="opening-clutter" transform="rotate(12 141 46)" style={{ animationDelay: '-0.12s' }}>
            <rect x="124" y="32" width="33" height="34" rx="3" fill="var(--color-butter)" />
            <path d="M136 41V53L146 47Z" fill="var(--color-spruce)" />
          </g>
          <g className="opening-clutter" transform="rotate(3 121 50)" style={{ animationDelay: '-0.2s' }}>
            <rect x="107" y="44" width="28" height="22" rx="3" fill="var(--color-lemon)" />
            <text x="121" y="57" textAnchor="middle" stroke="none" fill="var(--color-spruce)" fontSize="11" fontWeight="800" fontFamily="var(--font-jakarta), sans-serif">AD</text>
          </g>
        </g>

        <path d="M79 66H161C161 92 143 104 120 104S79 92 79 66Z" fill="var(--color-pistachio-soft)" />
        <path
          clipPath="url(#opening-bowl)"
          d="M70 74H170M70 82H170M70 90H170M70 98H170M88 60V106M96 60V106M104 60V106M112 60V106M120 60V106M128 60V106M136 60V106M144 60V106M152 60V106"
          stroke="var(--color-garden)" strokeWidth="0.9" strokeOpacity="0.55"
        />
        <path d="M79 66C79 92 97 104 120 104S161 92 161 66" stroke="var(--color-garden)" strokeWidth="3" />
        <rect x="160" y="59.5" width="62" height="8" rx="4" fill="var(--color-lemon)" />
        <rect x="70" y="58" width="100" height="11" rx="5.5" fill="var(--color-garden)" />
      </g>
    </svg>
  );
}
