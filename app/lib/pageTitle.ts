'use client';

import { useEffect } from 'react';

const COUNT = /^\(\d+\+?\) /;

/** A browser title with the number of new recipes from friends in front, or without one. */
export const withCount = (title: string, count: number) =>
  (count > 0 ? `(${count}) ` : '') + title.replace(COUNT, '');

/**
 * Names the page after what's on it, such as the recipe, once it has loaded. Until then (and
 * while name is empty) the title from the page's layout shows.
 */
export function usePageTitle(name: string | null | undefined) {
  useEffect(() => {
    if (!name) return;
    const before = document.title;
    const mine = `${name} | Syft`;
    document.title = mine;
    return () => {
      // Leave it alone if the next page has already set its own.
      if (withCount(document.title, 0) === mine) document.title = before;
    };
  }, [name]);
}

/** Keeps the number in front of whatever title each page sets. */
export function useTitleCount(count: number) {
  useEffect(() => {
    const apply = () => {
      const next = withCount(document.title, count);
      if (document.title !== next) document.title = next;
    };
    apply();
    if (count <= 0) return;
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [count]);
}
