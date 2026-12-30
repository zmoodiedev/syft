'use client';

import { startTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ErrorScreen from '@/app/components/ErrorScreen';
import { BURNT_PAGE } from '@/app/components/editorial/paper';
import { reportClientError } from '@/app/lib/report-client-error';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
    reportClientError(error);
  }, [error]);

  // refresh() re-fetches server components, so a server error gets a real second try.
  const retry = () => startTransition(() => { router.refresh(); reset(); });

  return (
    <ErrorScreen
      art="chef"
      title="Something"
      brushed="burned."
      recipe={BURNT_PAGE}
      body="This page hit an error on our end. We've been told about it. Give it another go."
      primary={{ label: 'Try again', onClick: retry }}
      secondary={{ label: 'Back to home', href: '/' }}
      footnote={error.digest ? <>If it keeps happening, <a href="/contact" className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">tell us</a> and include code <code className="font-mono text-spruce">{error.digest}</code>.</> : undefined}
    />
  );
}
