'use client';

import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { blockedPeople, unblockPerson } from '@/app/lib/safety';

/** The people you've blocked, in Edit profile. Shows nothing until there's someone in it. */
export default function BlockedPeople() {
  const [people, setPeople] = useState<{ id: string; name: string | null }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    blockedPeople().then(p => { if (!cancelled) setPeople(p); }).catch(() => { /* the rest of the page still works */ });
    return () => { cancelled = true; };
  }, []);

  const unblock = async (id: string, name: string) => {
    setBusy(id);
    try {
      await unblockPerson(id);
      setPeople(p => p.filter(x => x.id !== id));
      toast.success(`${name} is unblocked`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (people.length === 0) return null;
  return (
    <section aria-labelledby="blocked-h" className="rounded-2xl border border-spruce/10 bg-white p-6 sm:p-8 shadow-sm">
      <h2 id="blocked-h" className="font-display font-semibold text-spruce text-2xl leading-tight tracking-[-0.02em]">Blocked people</h2>
      <p className="mt-1.5 text-moss">You can’t find or add each other. Unblocking doesn’t make you friends again.</p>
      <ul className="mt-6 divide-y divide-spruce/10">
        {people.map(p => {
          const name = p.name || 'Someone';
          return (
            <li key={p.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <span className="min-w-0 truncate font-bold text-spruce">{name}</span>
              <button
                type="button"
                onClick={() => unblock(p.id, name)}
                disabled={busy !== null}
                aria-label={`Unblock ${name}`}
                className="shrink-0 rounded-full border-2 border-spruce/15 px-5 py-2 font-bold text-spruce transition-colors hover:border-spruce/40 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden"
              >
                {busy === p.id ? 'Unblocking...' : 'Unblock'}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
