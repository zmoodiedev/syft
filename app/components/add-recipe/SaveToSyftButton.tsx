'use client';

import { useEffect, useRef } from 'react';
import { FiBookmark } from 'react-icons/fi';
import { buildBookmarklet } from '@/app/lib/clip';

/** The real "Save to Syft" bookmarklet, to drag onto a bookmarks bar. */
export default function SaveToSyftButton({ onHint }: { onHint: (hint: string) => void }) {
  const ref = useRef<HTMLAnchorElement>(null);

  // React won't render javascript: links, so the href is set directly.
  useEffect(() => { ref.current?.setAttribute('href', buildBookmarklet(window.location.origin)); }, []);

  return (
    <a
      ref={ref}
      href="#"
      draggable
      onClick={e => { e.preventDefault(); onHint('Drag it onto your bookmarks bar. Clicking it here won’t do anything.'); }}
      className="inline-flex shrink-0 cursor-grab items-center gap-2 rounded-full bg-garden text-white px-6 py-3 font-bold shadow-[0_14px_30px_-12px_rgba(var(--shadow-rgb),0.55)] transition-colors hover:bg-spruce active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-garden"
    >
      <FiBookmark className="w-5 h-5" aria-hidden="true" />
      Save to Syft
    </a>
  );
}
