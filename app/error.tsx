'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { auth } from '@/app/lib/firebase';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    // Send it to /admin/dashboard. Best effort: a failed report changes nothing for the user.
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
  }, [error]);

  return (
    <div className="min-h-screen bg-mint flex items-center justify-center px-4 py-16">
      <motion.div
        className="w-full max-w-md text-center"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="w-16 h-16 rounded-2xl bg-spruce flex items-center justify-center mx-auto mb-6">
          <span className="text-2xl select-none">🍳</span>
        </div>

        <h1 className="text-2xl font-bold text-spruce mb-2">
          Something went wrong
        </h1>
        <p className="text-moss text-sm mb-8 max-w-xs mx-auto leading-relaxed">
          An unexpected error occurred. Try again, or head back home if the problem persists.
        </p>

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="px-5 py-2.5 bg-garden text-white text-sm font-semibold rounded-xl hover:bg-spruce transition-colors"
          >
            Try again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 bg-white border border-spruce/15 text-moss text-sm font-semibold rounded-xl hover:border-spruce/25 transition-colors"
          >
            Go home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
