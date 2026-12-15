/** Cookie choice, kept in localStorage. 'accepted' = analytics allowed, 'essential' = essentials only. */
export const COOKIE_CONSENT_KEY = 'syft_cookie_consent';
/** Fired on window whenever the choice changes. */
export const COOKIE_CONSENT_EVENT = 'syft:cookie-consent';

export type CookieChoice = 'accepted' | 'essential';

export function getCookieChoice(): CookieChoice | null {
  if (typeof window === 'undefined') return null;
  const v = localStorage.getItem(COOKIE_CONSENT_KEY);
  return v === 'accepted' || v === 'essential' ? v : null;
}

export function setCookieChoice(choice: CookieChoice) {
  localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT));
}
