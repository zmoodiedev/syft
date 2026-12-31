'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { HoldOpeningScreen } from '@/app/components/OpeningScreen';
import { notFound } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';

/**
 * Shows the admin pages only to admins. Everyone else, signed in or not, gets the site's
 * normal 404, and the page stays blank while it checks, so nothing hints that it's here.
 */
export default function AdminGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) { setAllowed(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/admin/me', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        if (!cancelled) setAllowed(res.ok);
      } catch {
        if (!cancelled) setAllowed(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user, loading]);

  if (allowed === false) notFound();
  if (allowed === null) return <HoldOpeningScreen />;
  return <>{children}</>;
}
