/**
 * Whether someone was signed in here last time. Finding out for sure takes a moment, so this
 * decides if an open page can show at once or should wait, instead of flashing its signed-out
 * version. Never use it to decide what someone may see.
 */
const KEY = 'syft_signed_in';

export function wasSignedIn(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

export function rememberSignedIn(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch { /* storage is blocked: open pages just show at once */ }
}
