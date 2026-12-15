'use client';

import { useEffect, useState } from 'react';
import { COOKIE_CONSENT_EVENT, CookieChoice, getCookieChoice, setCookieChoice } from '@/app/lib/consent';

const OPTIONS: { id: CookieChoice; label: string; note: string }[] = [
  { id: 'accepted', label: 'Allow analytics', note: 'Essentials, plus Google Analytics.' },
  { id: 'essential', label: 'Essentials only', note: 'Just what keeps you signed in.' },
];

/** The analytics on/off switch on the cookie page. */
export default function CookieChoiceControl() {
  const [choice, setChoice] = useState<CookieChoice | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setChoice(getCookieChoice());
    sync();
    window.addEventListener(COOKIE_CONSENT_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, sync);
  }, []);

  const pick = (c: CookieChoice) => {
    setCookieChoice(c);
    setSaved(true);
  };

  return (
    <fieldset>
      <legend className="sr-only">Analytics cookies</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {OPTIONS.map(o => {
          const on = choice === o.id;
          return (
            <label
              key={o.id}
              className={`flex cursor-pointer gap-3 rounded-2xl border-2 bg-white p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tomato ${
                on ? 'border-cast-iron' : 'border-cast-iron/10 hover:border-cast-iron/30'
              }`}
            >
              <input type="radio" name="cookie-choice" checked={on} onChange={() => pick(o.id)} className="sr-only" />
              <span aria-hidden="true" className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-cast-iron' : 'border-cast-iron/30'}`}>
                {on && <span className="h-2 w-2 rounded-full bg-tomato" />}
              </span>
              <span>
                <span className="block font-bold text-cast-iron">{o.label}</span>
                <span className="block text-sm text-steel">{o.note}</span>
              </span>
            </label>
          );
        })}
      </div>
      <p role="status" className="mt-3 text-sm text-steel">
        {saved ? 'Saved. This applies on this device.' : choice ? 'Your choice applies on this device.' : 'You haven’t chosen yet, so analytics is off.'}
      </p>
    </fieldset>
  );
}
