'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FiArrowLeft, FiEyeOff, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import ConfirmModal from '@/app/components/ConfirmModal';
import { HoldOpeningScreen } from '@/app/components/OpeningScreen';
import { useAuth } from '@/app/context/AuthContext';
import { reasonLabel } from '@/app/lib/reports';

/* ---------- Types (match app/api/admin/reports/route.ts) ---------- */

interface Person { id: string; name: string | null; deleted: boolean; suspended: boolean }
interface Report {
  id: string; kind: 'recipe' | 'user'; name: string; reason: string; details: string; status: 'open' | 'closed';
  at: number | null; closedAt: number | null; targetKey: string;
  target: Person | null; reporter: Person | null; gone: boolean; words: string | null;
  photo: { hidden: boolean; blurred: string | null } | null;
}
interface Data {
  open: Report[]; openTotal: number; closed: Report[];
  refused: { who: Person | null; times: number; last: number | null; why: string[] }[];
  suspended: { who: Person | null; at: number | null }[];
}
interface Ask { title: string; message: string; label: string; done: string; body: { action: string; reportId?: string; userId?: string } }

const day = (ms: number | null) =>
  ms ? new Date(ms).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Unknown time';
const nameOf = (p: Person | null) => (p ? p.name || (p.deleted ? 'Deleted account' : 'No name') : 'Someone without an account');
/** What Google's photo check calls things, in our words. */
const WHY: Record<string, string> = { adult: 'nudity', racy: 'suggestive', violence: 'violence' };

const button =
  'rounded-full border-2 border-spruce/15 px-4 py-2 text-sm font-bold text-spruce transition-colors enabled:hover:border-spruce/40 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden';
const dangerButton =
  'rounded-full bg-paprika-deep px-4 py-2 text-sm font-bold text-white transition-[filter] enabled:hover:brightness-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-spruce';
const card = 'bg-white rounded-2xl shadow-sm border border-spruce/10 p-5 sm:p-6';

export default function ReportsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [shown, setShown] = useState<Record<string, string>>({});

  const call = useCallback(async (body?: Ask['body']) => {
    const res = await fetch('/api/admin/reports', {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` },
      body: body && JSON.stringify(body),
      cache: 'no-store',
    });
    const answer = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(answer.error || 'That didn’t work.');
    return answer;
  }, [user]);

  const load = useCallback(async () => {
    if (!user) return;
    try { setData(await call()); setFailed(false); } catch { setFailed(true); }
  }, [user, call]);
  useEffect(() => { load(); }, [load]);

  const act = async (body: Ask['body'], done: string) => {
    setBusy(true);
    try {
      await call(body);
      toast.success(done);
      setAsk(null);
      setShown({});
      await load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const show = async (r: Report) => {
    setBusy(true);
    try {
      const { url } = await call({ action: 'view-photo', reportId: r.id });
      setShown(s => ({ ...s, [r.id]: url }));
      setAsk(null);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const suspendAsk = (p: Person): Ask => ({
    title: `Suspend ${nameOf(p)}?`,
    message: 'They’re signed out and can’t get back in. Nobody can see their profile or recipes, and their share links stop working. Copies friends saved stay. Nothing is deleted, and you can undo it here.',
    label: 'Suspend', done: 'Account suspended', body: { action: 'suspend', userId: p.id },
  });
  const reinstate = (p: Person) => act({ action: 'reinstate', userId: p.id }, 'They’re back in');

  if (!data) {
    if (!failed) return <HoldOpeningScreen />;
    return (
      <main className="min-h-screen bg-mint px-6 py-16">
        <h1 className="text-3xl">Reports didn’t load.</h1>
        <button onClick={load} className={`mt-6 ${button}`}>Try again</button>
      </main>
    );
  }

  const row = (r: Report) => {
    const child = r.reason === 'child';
    const open = r.status === 'open';
    return (
      <li key={r.id} className={`${card} ${child && open ? '!border-paprika' : ''}`}>
        <div className="flex flex-col sm:flex-row gap-5">
          {r.photo && (
            <div className="w-full sm:w-52 shrink-0">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-pistachio-soft">
                {(shown[r.id] || r.photo.blurred) && (
                  // Straight from Cloudinary, so no copy of it is saved anywhere else.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={shown[r.id] ?? r.photo.blurred!}
                    alt={shown[r.id] ? 'The reported photo' : 'The reported photo, blurred'}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 text-moss">
                  {r.photo.hidden && <><FiEyeOff aria-hidden /> Hidden from everyone</>}
                </span>
                {shown[r.id] ? (
                  <button onClick={() => setShown(s => Object.fromEntries(Object.entries(s).filter(([k]) => k !== r.id)))} className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4">Blur</button>
                ) : (
                  <button
                    onClick={() => setAsk({
                      title: 'Show the real photo?',
                      message: child
                        ? 'This was reported for putting a child at risk. If it looks like that from the report alone, don’t open it. Keep it hidden and contact the police or Cybertip.ca. Never save, screenshot or forward it.'
                        : 'It may be upsetting. Opening it is noted in the log.',
                      label: 'Show it', done: '', body: { action: 'view-photo', reportId: r.id },
                    })}
                    disabled={busy}
                    className="font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4"
                  >
                    Show
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className={`font-bold ${child ? 'text-paprika-deep' : 'text-spruce'}`}>{reasonLabel(r.reason)}</p>
            <h3 className="mt-1 font-display text-xl font-semibold text-spruce break-words">{r.name || 'No name'}</h3>
            <p className="mt-1 text-sm text-moss break-words">
              {r.kind === 'recipe' ? 'Recipe by ' : 'Profile of '}
              <span className="font-bold text-spruce">{nameOf(r.target)}</span>
              {r.target?.suspended && ' (suspended)'}
              {r.gone && '. The recipe has since been deleted'}
            </p>
            <p className="mt-1 text-sm text-moss break-words">Reported by {nameOf(r.reporter)}, {day(r.at)}</p>
            {r.details && <p className="mt-3 rounded-xl bg-mint px-4 py-3 text-spruce whitespace-pre-wrap break-words">{r.details}</p>}
            {r.words && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-bold text-spruce">Read the recipe</summary>
                <p className="mt-2 max-h-72 overflow-y-auto rounded-xl bg-mint px-4 py-3 text-moss whitespace-pre-wrap break-words">{r.words}</p>
              </details>
            )}
            {child && open && (
              <p className="mt-3 text-sm text-spruce">
                Keep the photo hidden and the report open until you’ve talked to the police or{' '}
                <a href="https://www.cybertip.ca" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-garden decoration-2 underline-offset-4">Cybertip.ca<span className="sr-only"> (opens in a new tab)</span></a>.
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {r.photo && !r.photo.hidden && (
                <button disabled={busy} className={dangerButton} onClick={() => setAsk({
                  title: 'Hide this photo?',
                  message: 'It disappears for everyone, including its owner and anyone who saved a copy. It’s locked away, not deleted, so you can put it back.',
                  label: 'Hide photo', done: 'Photo hidden', body: { action: 'hide-photo', reportId: r.id },
                })}>Hide photo</button>
              )}
              {r.photo?.hidden && (
                <button disabled={busy} className={button} onClick={() => setAsk({
                  title: 'Put this photo back?',
                  message: 'It goes back everywhere it was before, for everyone who could see it.',
                  label: 'Put it back', done: 'Photo is back', body: { action: 'restore-photo', reportId: r.id },
                })}>Put photo back</button>
              )}
              {r.target && !r.target.deleted && (r.target.suspended
                ? <button disabled={busy} className={button} onClick={() => reinstate(r.target!)}>Let them back in</button>
                : <button disabled={busy} className={button} onClick={() => setAsk(suspendAsk(r.target!))}>Suspend account</button>)}
              {open && (
                <button disabled={busy} className={button} onClick={() => setAsk({
                  title: 'Close this report?',
                  message: r.photo?.hidden
                    ? 'The photo stays hidden and locked away. Other reports about the same thing close too.'
                    : 'Use this when it’s dealt with, or there was nothing wrong. Other reports about the same thing close too.',
                  label: 'Close report', done: 'Report closed', body: { action: 'close', reportId: r.id },
                })}>Close report</button>
              )}
            </div>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="min-h-screen bg-mint">
      <ConfirmModal
        isOpen={!!ask}
        onClose={() => setAsk(null)}
        onConfirm={async () => {
          if (!ask) return;
          const r = ask.body.action === 'view-photo' && [...data.open, ...data.closed].find(x => x.id === ask.body.reportId);
          await (r ? show(r) : act(ask.body, ask.done));
        }}
        title={ask?.title ?? ''}
        message={ask?.message ?? ''}
        confirmLabel={ask?.label}
        loading={busy}
      />

      <main className="mx-auto max-w-4xl px-4 sm:px-8 py-8 sm:py-10 space-y-10">
        <div>
          <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-bold text-moss hover:text-spruce">
            <FiArrowLeft aria-hidden /> Dashboard
          </Link>
          <div className="mt-4 flex items-center justify-between gap-4">
            <h1 className="text-3xl sm:text-4xl">Reports</h1>
            <button onClick={load} aria-label="Refresh" className="h-10 w-10 rounded-full bg-white border border-spruce/10 text-spruce hover:border-garden flex items-center justify-center">
              <FiRefreshCw aria-hidden />
            </button>
          </div>
          <p className="mt-1 text-moss">
            {data.openTotal === 0 ? 'Nothing is waiting for you.' : `${data.openTotal} waiting. Photos stay blurred until you choose to see them.`}
          </p>
          {failed && <p role="alert" className="mt-2 text-sm font-bold text-paprika-deep">The latest didn’t load. What’s here may be old.</p>}
        </div>

        {data.open.length > 0 && (
          <section aria-labelledby="open-h">
            <h2 id="open-h" className="text-xl">Waiting</h2>
            <ul className="mt-4 space-y-4">{data.open.map(row)}</ul>
          </section>
        )}

        <section aria-labelledby="refused-h">
          <h2 id="refused-h" className="text-xl">Refused photos</h2>
          <p className="mt-1 text-moss">The last 100 photos the automatic check turned away. A few misses are normal. Look for someone who keeps trying.</p>
          <div className={`mt-4 ${card}`}>
            {data.refused.length === 0 ? <p className="text-moss">None so far.</p> : (
              <ul className="divide-y divide-spruce/10">
                {data.refused.map((r, i) => (
                  <li key={r.who?.id ?? i} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block font-bold text-spruce break-words">{nameOf(r.who)}</span>
                      <span className="block text-sm text-moss">
                        {r.times} {r.times === 1 ? 'photo' : 'photos'}, last on {day(r.last)}{r.why.length > 0 && ` (${r.why.map(w => WHY[w] ?? w).join(', ')})`}
                      </span>
                    </span>
                    {r.who && !r.who.deleted && !r.who.suspended && <button disabled={busy} className={button} onClick={() => setAsk(suspendAsk(r.who!))}>Suspend account</button>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {data.suspended.length > 0 && (
          <section aria-labelledby="suspended-h">
            <h2 id="suspended-h" className="text-xl">Suspended accounts</h2>
            <ul className={`mt-4 divide-y divide-spruce/10 ${card}`}>
              {data.suspended.map((s, i) => (
                <li key={s.who?.id ?? i} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block font-bold text-spruce break-words">{nameOf(s.who)}</span>
                    <span className="block text-sm text-moss">Since {day(s.at)}</span>
                  </span>
                  {s.who && <button disabled={busy} className={button} onClick={() => reinstate(s.who!)}>Let them back in</button>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {data.closed.length > 0 && (
          <section aria-labelledby="closed-h">
            <h2 id="closed-h" className="text-xl">Closed lately</h2>
            <ul className="mt-4 space-y-4">{data.closed.map(row)}</ul>
          </section>
        )}
      </main>
    </div>
  );
}
