import { useSyncExternalStore } from 'react';

/** The same answer for code that only runs in the browser, such as an effect. */
export const isInApp = () => /\bSyftApp\//.test(navigator.userAgent);

/**
 * True inside the Syft Android app, which adds "SyftApp/" to its user agent. The app sells
 * nothing, so Google Play lets it say in plain words that Pro is on our website. It must not
 * link to pricing or checkout, or show prices or upgrade buttons.
 * Always false during server rendering, then the real answer once the page is running.
 */
export function useInApp(): boolean {
  return useSyncExternalStore(
    () => () => {},
    isInApp,
    () => false,
  );
}
