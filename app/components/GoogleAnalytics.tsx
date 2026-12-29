'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { COOKIE_CONSENT_EVENT, getCookieChoice } from '@/app/lib/consent';

/** Loads Google Analytics only once the visitor has allowed analytics cookies. */
export default function GoogleAnalytics({ id }: { id: string }) {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const sync = () => {
      const ok = getCookieChoice() === 'accepted';
      setAllowed(ok);
      // Turned off after loading: stop sending and remove GA's cookies.
      (window as unknown as Record<string, boolean>)[`ga-disable-${id}`] = !ok;
      if (!ok) {
        const host = location.hostname.split('.').slice(-2).join('.');
        document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => n.startsWith('_ga')).forEach(n => {
          for (const domain of ['', `; domain=.${host}`, `; domain=${location.hostname}`]) {
            document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
          }
        });
      }
    };
    sync();
    window.addEventListener(COOKIE_CONSENT_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, sync);
  }, [id]);

  if (!id || !allowed) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${id}');
        `}
      </Script>
    </>
  );
}
