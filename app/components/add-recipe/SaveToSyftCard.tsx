'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FiBookmark } from 'react-icons/fi';
import SaveToSyftButton from './SaveToSyftButton';

/** A recipe page open in a browser, with the button in its bookmarks bar being clicked. */
function BrowserSketch() {
  return (
    <div aria-hidden="true" className="select-none overflow-hidden rounded-xl border border-spruce/10 bg-white shadow-[0_24px_44px_-26px_rgba(var(--shadow-rgb),0.5)]">
      <div className="flex items-center gap-3 px-4 py-2.5">
        <span className="flex gap-1.5">
          {[0, 1, 2].map(i => <span key={i} className="w-2 h-2 rounded-full bg-spruce/15" />)}
        </span>
        <span className="flex-1 truncate rounded-full bg-mint px-3 py-1 text-xs text-moss">a-recipe-you-found.com</span>
      </div>
      <div className="flex items-center gap-3 border-y border-spruce/10 bg-mint px-4 py-2">
        <span className="h-1.5 w-10 rounded-full bg-spruce/15" />
        <span className="h-1.5 w-7 rounded-full bg-spruce/15" />
        <span className="relative inline-flex items-center gap-1.5 rounded-full bg-garden px-2.5 py-1 text-xs font-bold text-white">
          <FiBookmark className="w-3 h-3" />
          Save to Syft
          <svg viewBox="0 0 20 24" className="absolute -bottom-4 right-1 w-5 h-6 drop-shadow-sm">
            <path d="M3 2v16l4.2-3.8 2.7 6.3 3-1.3-2.7-6.1H16L3 2Z" fill="white" stroke="var(--color-spruce)" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <div className="flex gap-4 px-4 pt-5 pb-5">
        <div className="min-w-0 flex-1">
          <p className="font-display font-semibold text-spruce text-lg leading-none tracking-[-0.02em]">Lemony Lentil Soup</p>
          <div className="mt-3.5 space-y-2">
            {['w-full', 'w-11/12', 'w-3/4'].map(w => <span key={w} className={`block h-1.5 rounded-full bg-spruce/10 ${w}`} />)}
          </div>
        </div>
        <span className="w-20 shrink-0 rounded-lg bg-pistachio/60" />
      </div>
    </div>
  );
}

/** Above the link box on computers, where it's the best way to save from a website: what the button does, and the button itself. */
export default function SaveToSyftCard() {
  const [hint, setHint] = useState<string | null>(null);

  return (
    <section aria-labelledby="save-button-title" className="grid grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] items-center gap-8 lg:gap-14 rounded-2xl bg-pistachio-soft border border-spruce/10 p-6 lg:p-8">
      <div>
        <h2 id="save-button-title" className="font-display font-semibold text-spruce text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.05] tracking-[-0.025em]">
          Save it in one click.
        </h2>
        <p className="mt-2 text-moss leading-relaxed">
          Drag this button up to your bookmarks bar. Then click it on any recipe page, and Syft opens with the recipe
          filled in. It works on big sites like Allrecipes, where pasting a link doesn&rsquo;t.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <SaveToSyftButton onHint={setHint} />
          <Link href="/save-to-syft" className="text-sm font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4 hover:decoration-spruce">
            Need a hand?
          </Link>
        </div>
        <p role="status" className={hint ? 'mt-4 text-sm text-spruce' : 'sr-only'}>{hint}</p>
      </div>
      <BrowserSketch />
    </section>
  );
}
