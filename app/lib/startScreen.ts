/**
 * The app's start screen draws behind the phone's status bar. The app only decides that when a
 * page fully loads (it looks for viewport-fit=cover), and the choice sticks until the next full
 * load. So the start screen is entered and left with full loads, and every other page keeps the
 * normal cream strip. The cookie tells the server someone is signed in on this phone, so it
 * sends a plain page to wait on instead.
 */
export const APP_SIGNED_IN_COOKIE = 'syft_app_signed_in';

export function setSignedInCookie(signedIn: boolean) {
  const secure = location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${APP_SIGNED_IN_COOKIE}=${signedIn ? 1 : ''}; path=/; max-age=${signedIn ? 60 * 60 * 24 * 365 : 0}; samesite=lax${secure}`;
}

/** True if this document was loaded as the start screen, not reached by a move inside the page. */
export function loadedAsStartScreen(): boolean {
  const entry = performance.getEntriesByType('navigation')[0];
  return !!entry && ['/', '/welcome'].includes(new URL(entry.name).pathname);
}

/** Leaves for another page with a full load. `replace` keeps this page out of Back. */
export function fullLoad(path: string, replace = false) {
  if (replace) window.location.replace(path);
  else window.location.assign(path);
}
