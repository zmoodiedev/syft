/** What to tell someone whose browser stopped Google sign-in, or null if it was something else. */
export function googleBlockedMessage(err: unknown): string | null {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'auth/popup-blocked') return 'Your browser blocked the Google window. Allow pop-ups for Syft and try again.';
  // Firebase's catch-all. Usually Google's script didn't load, often because of an ad blocker.
  if (code === 'auth/internal-error') return "Google sign-in didn't load. If you use an ad or privacy blocker, turn it off for Syft and try again.";
  return null;
}
