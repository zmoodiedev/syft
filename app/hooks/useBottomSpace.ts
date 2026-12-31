'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Makes room at the end of the page for a banner pinned to the bottom of the screen, so whatever
 * it covers can be scrolled clear of it. Sets --banner-space, which globals.css and Footer use.
 */
export function useBottomSpace(ref: RefObject<HTMLElement | null>, showing: boolean) {
  useEffect(() => {
    const banner = ref.current;
    if (!showing || !banner) return;
    const root = document.documentElement;
    // The banner, plus the gaps below and above it.
    const measure = () => root.style.setProperty('--banner-space', `calc(${banner.offsetHeight}px + 2rem)`);
    measure();
    // Its height changes when the phone is turned or the text gets bigger.
    const observer = new ResizeObserver(measure);
    observer.observe(banner);
    return () => { observer.disconnect(); root.style.removeProperty('--banner-space'); };
  }, [ref, showing]);
}
