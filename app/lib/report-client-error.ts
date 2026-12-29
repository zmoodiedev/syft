import { auth } from '@/app/lib/firebase';

/**
 * Send a browser crash to /api/errors so it shows on /admin. Best effort: a failed report
 * changes nothing for the user.
 */
export function reportClientError(error: Error & { digest?: string }) {
  (async () => {
    const token = await auth.currentUser?.getIdToken().catch(() => undefined);
    await fetch('/api/errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({
        message: error.message?.slice(0, 500),
        stack: error.stack?.slice(0, 3000),
        digest: error.digest,
        path: window.location.pathname,
      }),
      keepalive: true,
    });
  })().catch(() => {});
}
