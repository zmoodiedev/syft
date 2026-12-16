'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { FiBookmark } from 'react-icons/fi';
import { buildBookmarklet } from '@/app/lib/clip';

export default function SaveToSyftPage() {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [code, setCode] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    const c = buildBookmarklet(window.location.origin);
    setCode(c);
    // React won't render javascript: links, so the href is set directly.
    linkRef.current?.setAttribute('href', c);
    setIsMac(/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent));
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setHint('Copied. Make a new bookmark, name it Save to Syft, and paste this in as its address.');
    } catch {
      setHint('Your browser wouldn’t let us copy it. Try dragging the button instead.');
    }
  };

  const fade = (i: number) => ({
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay: i * 0.1 },
  });

  return (
    <div className="bg-eggshell min-h-screen">
      <div className="container mx-auto max-w-3xl px-6 pt-14 pb-24">
        <motion.h1 {...fade(0)} className="font-display font-semibold text-cast-iron text-[clamp(2.25rem,5vw,3.25rem)] leading-[1.02] tracking-[-0.03em]">
          Save recipes from any site in one click.
        </motion.h1>
        <motion.p {...fade(1)} className="mt-4 text-lg text-steel leading-relaxed max-w-2xl">
          Some sites won&rsquo;t let Syft fetch their recipes. This button works on those too, because it reads the recipe
          straight from the page you already have open.
        </motion.p>

        <motion.section {...fade(2)} aria-labelledby="install-title" className="mt-10 rounded-2xl bg-cream border-2 border-cast-iron/10 p-6 sm:p-8">
          <h2 id="install-title" className="font-display font-semibold text-cast-iron text-2xl tracking-[-0.02em]">Add it to your browser</h2>
          <ol className="mt-4 space-y-3 text-cast-iron leading-relaxed list-decimal pl-5 marker:font-bold marker:text-tomato">
            <li>
              Show your bookmarks bar. Press <kbd className="rounded-md bg-white border border-cast-iron/15 px-1.5 py-0.5 text-sm font-bold">{isMac ? '⌘ Shift B' : 'Ctrl Shift B'}</kbd> if it&rsquo;s hidden.
            </li>
            <li>Drag this button up onto the bar.</li>
          </ol>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
            <a
              ref={linkRef}
              href="#"
              draggable
              onClick={e => { e.preventDefault(); setHint('Drag it onto your bookmarks bar. Clicking it here won’t do anything.'); }}
              className="inline-flex cursor-grab items-center gap-2 rounded-full bg-cast-iron text-cream px-7 py-3.5 text-lg font-bold shadow-[0_14px_30px_-12px_rgba(44,26,14,0.55)] active:cursor-grabbing"
            >
              <FiBookmark className="w-5 h-5" aria-hidden="true" />
              Save to Syft
            </a>
            <button type="button" onClick={copy} disabled={!code} className="text-sm font-bold text-steel hover:text-cast-iron transition-colors">
              Can&rsquo;t drag it? Copy the code
            </button>
          </div>
          {hint && <p role="status" className="mt-4 text-sm text-cast-iron">{hint}</p>}
        </motion.section>

        <motion.section {...fade(3)} aria-labelledby="use-title" className="mt-10">
          <h2 id="use-title" className="font-display font-semibold text-cast-iron text-2xl tracking-[-0.02em]">Using it</h2>
          <p className="mt-3 text-steel leading-relaxed">
            Open a recipe, then click <span className="font-bold text-cast-iron">Save to Syft</span> in your bookmarks bar.
            Syft opens in a new tab with the recipe filled in, ready to check and save. Most big recipe sites label their
            recipes, so it&rsquo;s usually instant. If a site doesn&rsquo;t, we take the page text and sort it out for you.
          </p>
          <p className="mt-3 text-steel leading-relaxed">
            Nothing is saved until you check it and hit save. On your phone, use{' '}
            <Link href="/add-recipe" className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">Import a link</Link>{' '}
            instead. If a site won&rsquo;t let us in, you can paste the recipe there.
          </p>
        </motion.section>
      </div>
    </div>
  );
}
