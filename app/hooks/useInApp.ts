import { useSyncExternalStore } from 'react';

/**
 * True inside the Syft Android app, which adds "SyftApp/" to its user agent. Google Play only
 * allows Play billing for digital goods in apps, so the app hides Stripe upgrades.
 * Always false during server rendering, then the real answer once the page is running.
 */
export function useInApp(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => /\bSyftApp\//.test(navigator.userAgent),
    () => false,
  );
}
