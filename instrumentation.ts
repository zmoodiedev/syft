import type { Instrumentation } from 'next';

// Any error a route handler, server component or server action doesn't catch ends up here.
// Saved to Firestore so it shows on /admin.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  // The import has to sit inside this check, or the edge build tries to bundle firebase-admin.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { logError, errorMessage } = await import('./lib/error-log');
    const e = err as Error & { digest?: string };
    await logError({
      source: `next/${context.routeType}`,
      message: errorMessage(err),
      stack: e?.stack,
      digest: e?.digest,
      path: request.path,
      method: request.method,
      context: { route: context.routePath, renderSource: context.renderSource ?? null },
    });
  }
};
