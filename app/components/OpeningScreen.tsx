'use client';

import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import Sifting from './Sifting';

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
      data-nosnippet=""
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
