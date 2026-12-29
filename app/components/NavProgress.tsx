'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';

type Run = { id: number; from: string };

/**
 * A thin bar along the top that starts the moment a link to another page is tapped and
 * finishes when that page shows, so a slow load never looks like a missed tap.
 */
export default function NavProgress() {
  const pathname = usePathname();
  const [run, setRun] = useState<Run | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;

      const id = Date.now();
      setRun({ id, from: location.pathname });
      // If the page never changes (the click was cancelled), finish anyway.
      setTimeout(() => setRun(r => (r?.id === id ? { id, from: '' } : r)), 10000);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  if (!run) return null;
  const loading = run.from === pathname;

  return (
    <motion.div
      key={run.id}
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-[300] h-[3px] bg-garden origin-left pointer-events-none"
      initial={{ scaleX: 0, opacity: 1 }}
      animate={
        loading
          ? { scaleX: 0.85, transition: { duration: 8, ease: [0.1, 0.8, 0.2, 1] } }
          : { scaleX: 1, opacity: 0, transition: { scaleX: { duration: 0.2 }, opacity: { duration: 0.3, delay: 0.15 } } }
      }
      onAnimationComplete={() => {
        if (!loading) setRun(r => (r?.id === run.id ? null : r));
      }}
    />
  );
}
