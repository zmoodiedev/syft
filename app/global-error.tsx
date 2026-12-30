'use client';

import { useEffect } from 'react';
import { Nunito, Fraunces } from 'next/font/google';
import '@/app/globals.css';
import ErrorScreen from '@/app/components/ErrorScreen';
import { BURNT_PAGE } from '@/app/components/editorial/paper';
import { reportClientError } from '@/app/lib/report-client-error';

const body = Nunito({ variable: '--font-jakarta', subsets: ['latin'], weight: ['400', '600', '700'] });
const display = Fraunces({ variable: '--font-baloo_2', subsets: ['latin'], weight: ['600'] });

/** Only shows when the root layout itself crashes, so it brings its own <html>, fonts and styles. */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    reportClientError(error);
  }, [error]);

  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body className="font-sans antialiased">
        <ErrorScreen
          art="chef"
          title="Something"
          brushed="burned."
          recipe={BURNT_PAGE}
          body="Syft hit an error on our end. We've been told about it. Reload to try again."
          primary={{ label: 'Reload', onClick: () => window.location.reload() }}
          footnote={error.digest ? <>Error code <code className="font-mono text-spruce">{error.digest}</code></> : undefined}
        />
      </body>
    </html>
  );
}
