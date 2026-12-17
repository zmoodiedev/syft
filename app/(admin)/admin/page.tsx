'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  FiAlertTriangle, FiCheckCircle, FiChevronDown, FiHelpCircle, FiRefreshCw, FiXCircle,
} from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';

/* ---------- Types (match app/api/admin/dashboard/route.ts) ---------- */

type Status = 'ok' | 'warn' | 'fail' | 'unknown';
type Part<T> = { data: T | null; error: string | null };

interface Members {
  total: number; truncated: boolean; profiles: number;
  newToday: number; new7: number; newPrev7: number; new30: number;
  active7: number; active30: number;
  pro: number; beta: number; pastDue: number; cancelling: number; admins: number;
  unverified: number; unverifiedOld: number; disabled: number; google: number; password: number;
  signupTimes: number[];
  newest: { uid: string; name: string | null; email: string | null; createdAt: number; provider: string; verified: boolean; tier: string }[];
}
interface Content {
  total: number; new7: number; isPublic: number; locked: number; shares7: number;
  friendships: number; pendingRequests: number; gatedRequests: number;
}
interface Activity {
  counts: Record<string, { d7: number; d30: number }>;
  recent: { id: string; type: string; userId: string; at: number | null }[];
}
interface ErrorLog {
  id: string; source: string; level: string; message: string; stack: string | null; path: string | null;
  method: string | null; digest: string | null; userId: string | null; context: Record<string, unknown> | null; at: number | null;
}
interface Errors {
  last24h: number; last7d: number; errors7d: number;
  top: { source: string; message: string; level: string; count: number; last: number }[];
  recent: ErrorLog[];
}
interface Service { name: string; purpose: string; ok: boolean; ms: number | null; error: string | null; keyOnly?: boolean }
interface Check { id: string; label: string; status: Status; detail: string }
interface Dashboard {
  generatedAt: number;
  deploy: { env: string; branch: string | null; commit: string | null; commitMessage: string | null; region: string | null; nextVersion: string };
  members: Part<Members>; content: Part<Content>; activity: Part<Activity>;
  errors: Part<Errors>; services: Part<Service[]>; security: Part<Check[]>;
}

/* ---------- Helpers ---------- */

const nf = new Intl.NumberFormat('en-CA');
const n = (v: number) => nf.format(v);

function ago(ms: number | null) {
  if (!ms) return 'unknown';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ms).toLocaleDateString('en-CA');
}

const EVENT_LABELS: Record<string, string> = {
  upgrade_modal_opened: 'Upgrade prompt shown',
  checkout_started: 'Checkout started',
  subscription_activated: 'Subscribed',
  subscription_reactivated: 'Resubscribed',
  subscription_cancelled: 'Cancelled',
  recipe_limit_reached: 'Hit the recipe limit',
  account_deleted: 'Deleted account',
};
const eventLabel = (t: string) => EVENT_LABELS[t] ?? t.replace(/_/g, ' ');

const STATUS: Record<Status, { icon: ReactNode; label: string; text: string; bg: string }> = {
  ok:      { icon: <FiCheckCircle aria-hidden />,   label: 'OK',      text: 'text-garden',       bg: 'bg-pistachio-soft' },
  warn:    { icon: <FiAlertTriangle aria-hidden />, label: 'Check',   text: 'text-paprika-deep', bg: 'bg-butter/60' },
  fail:    { icon: <FiXCircle aria-hidden />,       label: 'Fix',     text: 'text-paprika-deep', bg: 'bg-paprika/10' },
  unknown: { icon: <FiHelpCircle aria-hidden />,    label: 'Unknown', text: 'text-moss',         bg: 'bg-mint' },
};

/* ---------- Building blocks ---------- */

function Section({ title, aside, children, delay = 0 }: { title: string; aside?: ReactNode; children: ReactNode; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="bg-white rounded-2xl shadow-sm border border-spruce/10 p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2 className="font-display text-xl font-bold text-spruce">{title}</h2>
        {aside && <div className="text-sm text-moss">{aside}</div>}
      </div>
      {children}
    </motion.section>
  );
}

function PartError({ error }: { error: string }) {
  return <p className="text-sm text-paprika-deep">Couldn&apos;t load this part: {error}</p>;
}

function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl bg-mint border border-spruce/10 p-4">
      <div className="text-sm text-moss">{label}</div>
      <div className="font-display text-3xl font-bold text-spruce mt-1 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-moss mt-1">{sub}</div>}
    </div>
  );
}

function MiniStat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-spruce/10 last:border-0">
      <span className="text-sm text-moss">{label}</span>
      <span className={`font-bold tabular-nums ${warn && value > 0 ? 'text-paprika-deep' : 'text-spruce'}`}>{n(value)}</span>
    </div>
  );
}

function StatusPill({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${s.bg} ${s.text}`}>
      {s.icon}{s.label}
    </span>
  );
}

/** Daily signups for the last 30 days, grouped by the viewer's own days. */
function SignupChart({ times }: { times: number[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const days = useMemo(() => {
    const out: { label: string; count: number }[] = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let i = 29; i >= 0; i--) {
      const start = new Date(today); start.setDate(today.getDate() - i);
      const end = new Date(start); end.setDate(start.getDate() + 1);
      out.push({
        label: start.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }),
        count: times.filter(t => t >= start.getTime() && t < end.getTime()).length,
      });
    }
    return out;
  }, [times]);
  const max = Math.max(1, ...days.map(d => d.count));
  const H = 120;

  if (!times.length) {
    return <p className="text-sm text-moss rounded-xl bg-mint border border-spruce/10 p-4">No signups in the last 30 days.</p>;
  }

  return (
    <figure>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <div className="flex items-end gap-[2px] border-b border-spruce/20" style={{ height: H }}>
          {days.map((d, i) => (
            <div
              key={i}
              className="flex-1 h-full flex items-end cursor-default"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              tabIndex={0}
              aria-label={`${d.label}: ${d.count} signups`}
            >
              <div
                className={`w-full rounded-t-[4px] transition-colors ${hover === i ? 'bg-spruce' : 'bg-garden'}`}
                style={{ height: d.count ? Math.max(3, (d.count / max) * (H - 8)) : 0 }}
              />
            </div>
          ))}
        </div>
        {hover !== null && (
          <div
            className="absolute -top-2 -translate-y-full -translate-x-1/2 rounded-lg bg-spruce text-white text-xs px-2.5 py-1.5 whitespace-nowrap pointer-events-none shadow-sm"
            style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}
          >
            <span className="font-bold">{days[hover].count}</span> on {days[hover].label}
          </div>
        )}
      </div>
      <figcaption className="flex justify-between text-xs text-moss mt-1.5">
        <span>{days[0].label}</span>
        <span>Peak {max} a day</span>
        <span>Today</span>
      </figcaption>
    </figure>
  );
}

function ErrorRow({ log }: { log: ErrorLog }) {
  const [open, setOpen] = useState(false);
  const warn = log.level === 'warn';
  return (
    <li className="border-b border-spruce/10 last:border-0">
      <button onClick={() => setOpen(o => !o)} className="w-full text-left py-3 flex items-start gap-3" aria-expanded={open}>
        <span className={`mt-0.5 shrink-0 ${warn ? 'text-moss' : 'text-paprika-deep'}`}>
          {warn ? <FiAlertTriangle aria-label="Warning" /> : <FiXCircle aria-label="Error" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-spruce break-words">{log.message}</span>
          <span className="block text-xs text-moss mt-0.5">
            {log.source}{log.path ? ` · ${log.method ? `${log.method} ` : ''}${log.path}` : ''} · {ago(log.at)}
          </span>
        </span>
        <FiChevronDown className={`mt-1 shrink-0 text-moss transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="pb-4 pl-7 space-y-2 text-xs text-moss">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {log.at && <><dt className="font-bold">When</dt><dd>{new Date(log.at).toLocaleString('en-CA')}</dd></>}
            {log.userId && <><dt className="font-bold">User</dt><dd className="font-mono break-all">{log.userId}</dd></>}
            {log.digest && <><dt className="font-bold">Digest</dt><dd className="font-mono">{log.digest}</dd></>}
            {log.context && Object.entries(log.context).map(([k, v]) => (
              <span key={k} className="contents"><dt className="font-bold">{k}</dt><dd className="break-all">{String(v)}</dd></span>
            ))}
          </dl>
          {log.stack && (
            <pre className="bg-mint border border-spruce/10 rounded-lg p-3 overflow-x-auto whitespace-pre text-[11px] leading-relaxed">{log.stack}</pre>
          )}
        </div>
      )}
    </li>
  );
}

/* ---------- Page ---------- */

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'denied'>('loading');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/dashboard', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (res.status === 401 || res.status === 404) { setState('denied'); return; }
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      setState('ready');
    } catch {
      setState(s => (s === 'ready' ? s : 'denied'));
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { if (!authLoading) load(); }, [authLoading, load]);

  // Fresh numbers every 5 minutes while the tab is open.
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 5 * 60_000);
    return () => clearInterval(id);
  }, [load]);

  // Anyone who isn't an admin gets the site's normal 404, with nothing to say a page is here.
  // A failed first load does the same, so an error can't give it away either.
  if (state === 'denied') notFound();

  // Blank until the server says yes, so the page gives nothing away while it checks.
  if (state !== 'ready' || !data) return <main className="min-h-screen bg-mint" />;

  const { members: m, content: c, activity: a, errors: e, services: s, security: sec, deploy } = data;
  const checks = sec.data ?? [];
  const failing = checks.filter(x => x.status === 'fail').length;
  const warning = checks.filter(x => x.status === 'warn').length;
  const servicesDown = (s.data ?? []).filter(x => !x.ok).length;
  const counts = a.data?.counts ?? {};
  const c7 = (t: string) => counts[t]?.d7 ?? 0;
  const c30 = (t: string) => counts[t]?.d30 ?? 0;

  const weekDelta = m.data ? m.data.new7 - m.data.newPrev7 : 0;
  const allClear = failing === 0 && warning === 0 && servicesDown === 0 && (e.data?.last24h ?? 0) === 0;

  return (
    <main className="min-h-screen bg-mint">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-spruce">Syft admin</h1>
            <p className="text-sm text-moss mt-1">
              {deploy.env}{deploy.branch ? ` · ${deploy.branch}` : ''}{deploy.commit ? ` @ ${deploy.commit}` : ''}
              {deploy.region ? ` · ${deploy.region}` : ''} · Next.js {deploy.nextVersion}
            </p>
            {deploy.commitMessage && <p className="text-xs text-moss/80 mt-0.5">{deploy.commitMessage}</p>}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-moss">Updated {ago(data.generatedAt)}</span>
            <button
              onClick={load}
              disabled={refreshing}
              className="inline-flex items-center gap-2 bg-garden text-white hover:bg-spruce rounded-full px-4 py-2 text-sm font-bold transition-colors disabled:opacity-60"
            >
              <FiRefreshCw className={refreshing ? 'animate-spin' : ''} aria-hidden /> Refresh
            </button>
          </div>
        </header>

        {/* What needs attention */}
        <div
          role="status"
          className={`rounded-2xl border-l-4 px-5 py-4 ${allClear ? 'border-garden bg-pistachio-soft' : 'border-paprika bg-white shadow-sm'}`}
        >
          {allClear ? (
            <p className="font-bold text-spruce flex items-center gap-2"><FiCheckCircle className="text-garden" aria-hidden /> All clear. No failing checks, no errors in the last day.</p>
          ) : (
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              {failing > 0 && <span className="font-bold text-paprika-deep">{failing} security check{failing === 1 ? '' : 's'} failing</span>}
              {warning > 0 && <span className="font-bold text-paprika-deep">{warning} to look at</span>}
              {servicesDown > 0 && <span className="font-bold text-paprika-deep">{servicesDown} service{servicesDown === 1 ? '' : 's'} down</span>}
              {(e.data?.last24h ?? 0) > 0 && <span className="font-bold text-paprika-deep">{e.data!.last24h} error log{e.data!.last24h === 1 ? '' : 's'} in the last day</span>}
            </div>
          )}
        </div>

        {/* Members */}
        <Section title="Members" aside={m.data?.truncated ? 'Counted the first 20,000' : undefined}>
          {m.error || !m.data ? <PartError error={m.error ?? 'No data'} /> : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Stat label="Total accounts" value={n(m.data.total)} sub={`${n(m.data.newToday)} today · ${n(m.data.new30)} in 30 days`} />
                <Stat
                  label="New this week"
                  value={n(m.data.new7)}
                  sub={weekDelta === 0 ? 'Same as last week' : `${weekDelta > 0 ? '+' : ''}${weekDelta} on last week (${m.data.newPrev7})`}
                />
                <Stat
                  label="Pro accounts"
                  value={n(m.data.pro)}
                  sub={m.data.total ? `${((m.data.pro / m.data.total) * 100).toFixed(1)}% of accounts` : undefined}
                />
                <Stat label="Active this week" value={n(m.data.active7)} sub={`${n(m.data.active30)} in 30 days`} />
              </div>
              <div className="grid lg:grid-cols-[2fr_1fr] gap-6">
                <div>
                  <h3 className="text-sm font-bold text-spruce mb-6">Signups a day, last 30 days</h3>
                  <SignupChart times={m.data.signupTimes} />
                </div>
                <div>
                  <MiniStat label="Beta testers" value={m.data.beta} />
                  <MiniStat label="Payment past due" value={m.data.pastDue} warn />
                  <MiniStat label="Cancelling at period end" value={m.data.cancelling} warn />
                  <MiniStat label="Unverified email" value={m.data.unverified} />
                  <MiniStat label="Signed up with Google" value={m.data.google} />
                  <MiniStat label="Signed up with email" value={m.data.password} />
                  <MiniStat label="Accounts without a profile" value={Math.max(0, m.data.total - m.data.profiles)} warn />
                  {m.data.disabled > 0 && <MiniStat label="Disabled" value={m.data.disabled} />}
                </div>
              </div>
              <div>
                <h3 className="text-sm font-bold text-spruce mb-2">Newest members</h3>
                <div className="overflow-x-auto -mx-5 sm:mx-0">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead>
                      <tr className="text-left text-moss border-b border-spruce/15">
                        <th className="font-bold py-2 px-5 sm:px-0 sm:pr-4">Name</th>
                        <th className="font-bold py-2 pr-4">Email</th>
                        <th className="font-bold py-2 pr-4">Plan</th>
                        <th className="font-bold py-2 pr-4">Sign-in</th>
                        <th className="font-bold py-2">Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {m.data.newest.map(u => (
                        <tr key={u.uid} className="border-b border-spruce/10 last:border-0">
                          <td className="py-2 px-5 sm:px-0 sm:pr-4 text-spruce font-bold">
                            <Link href={`/profile/${u.uid}`} className="hover:text-garden">{u.name || 'No name'}</Link>
                          </td>
                          <td className="py-2 pr-4 text-moss break-all">{u.email ?? '–'}</td>
                          <td className="py-2 pr-4 text-moss">{u.tier}</td>
                          <td className="py-2 pr-4 text-moss">
                            {u.provider}{u.provider === 'Email' && !u.verified && <span className="text-paprika-deep font-bold"> · unverified</span>}
                          </td>
                          <td className="py-2 text-moss whitespace-nowrap">{ago(u.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </Section>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Security */}
          <Section title="Security checks" delay={0.05} aside={sec.data ? `${checks.filter(x => x.status === 'ok').length} of ${checks.length} OK` : undefined}>
            {sec.error || !sec.data ? <PartError error={sec.error ?? 'No data'} /> : (
              <ul className="space-y-3">
                {[...checks].sort((x, y) => ['fail', 'warn', 'unknown', 'ok'].indexOf(x.status) - ['fail', 'warn', 'unknown', 'ok'].indexOf(y.status)).map(ch => (
                  <li key={ch.id} className="flex items-start gap-3">
                    <StatusPill status={ch.status} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-spruce">{ch.label}</div>
                      <div className="text-xs text-moss break-words">{ch.detail}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* Services */}
          <Section title="Services" delay={0.1}>
            {s.error || !s.data ? <PartError error={s.error ?? 'No data'} /> : (
              <ul>
                {s.data.map(svc => (
                  <li key={svc.name} className="flex items-center gap-3 py-2.5 border-b border-spruce/10 last:border-0">
                    <StatusPill status={svc.ok ? 'ok' : 'fail'} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-spruce">{svc.name} <span className="font-normal text-moss">· {svc.purpose}</span></div>
                      {svc.error && <div className="text-xs text-paprika-deep break-words">{svc.error}</div>}
                    </div>
                    <span className="text-xs text-moss tabular-nums whitespace-nowrap">
                      {svc.keyOnly ? 'Key set' : svc.ms !== null ? `${svc.ms} ms` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-moss mt-3">Anthropic, Resend and web push are only checked for a key, so the dashboard doesn&apos;t spend money.</p>
          </Section>
        </div>

        {/* Errors */}
        <Section
          title="Errors"
          delay={0.15}
          aside={e.data ? `${n(e.data.last24h)} in 24h · ${n(e.data.errors7d)} errors and ${n(e.data.last7d - e.data.errors7d)} warnings in 7 days` : undefined}
        >
          {e.error || !e.data ? <PartError error={e.error ?? 'No data'} /> : e.data.recent.length === 0 ? (
            <p className="text-sm text-moss">No errors logged. Server errors and crashes people hit in the browser show up here.</p>
          ) : (
            <div className="grid lg:grid-cols-[1fr_1.4fr] gap-6">
              <div>
                <h3 className="text-sm font-bold text-spruce mb-2">Most common this week</h3>
                {e.data.top.length === 0 ? <p className="text-sm text-moss">None this week.</p> : (
                  <ul className="space-y-2">
                    {e.data.top.map((g, i) => (
                      <li key={i} className="rounded-xl bg-mint border border-spruce/10 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-sm text-spruce font-bold break-words min-w-0">{g.message}</span>
                          <span className="shrink-0 rounded-full bg-white border border-spruce/15 px-2 text-xs font-bold text-spruce tabular-nums">×{g.count}</span>
                        </div>
                        <div className="text-xs text-moss mt-1">{g.source}{g.level === 'warn' ? ' · warning' : ''} · last {ago(g.last)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="text-sm font-bold text-spruce mb-1">Latest</h3>
                <ul className="max-h-[520px] overflow-y-auto pr-1">
                  {e.data.recent.map(log => <ErrorRow key={log.id} log={log} />)}
                </ul>
              </div>
            </div>
          )}
        </Section>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Revenue funnel and activity */}
          <Section title="Upgrades" delay={0.2}>
            {a.error || !a.data ? <PartError error={a.error ?? 'No data'} /> : (
              <>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-moss border-b border-spruce/15">
                      <th className="font-bold py-2">Event</th>
                      <th className="font-bold py-2 text-right">7 days</th>
                      <th className="font-bold py-2 text-right">30 days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {['upgrade_modal_opened', 'checkout_started', 'subscription_activated', 'subscription_reactivated', 'subscription_cancelled', 'recipe_limit_reached', 'account_deleted'].map(t => (
                      <tr key={t} className="border-b border-spruce/10 last:border-0">
                        <td className="py-2 text-spruce">{eventLabel(t)}</td>
                        <td className="py-2 text-right tabular-nums text-spruce font-bold">{n(c7(t))}</td>
                        <td className="py-2 text-right tabular-nums text-moss">{n(c30(t))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {c30('checkout_started') > 0 && (
                  <p className="text-xs text-moss mt-3">
                    {Math.round((c30('subscription_activated') / c30('checkout_started')) * 100)}% of checkouts in the last 30 days ended in a subscription.
                  </p>
                )}
                <h3 className="text-sm font-bold text-spruce mt-6 mb-1">Recent</h3>
                <ul className="text-sm">
                  {a.data.recent.slice(0, 10).map(ev => (
                    <li key={ev.id} className="flex justify-between gap-3 py-1.5 border-b border-spruce/10 last:border-0">
                      <span className="text-spruce">{eventLabel(ev.type)}</span>
                      <span className="text-moss whitespace-nowrap">{ago(ev.at)}</span>
                    </li>
                  ))}
                  {a.data.recent.length === 0 && <li className="text-moss">Nothing yet.</li>}
                </ul>
              </>
            )}
          </Section>

          {/* Content */}
          <Section title="Recipes and sharing" delay={0.25}>
            {c.error || !c.data ? <PartError error={c.error ?? 'No data'} /> : (
              <>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <Stat label="Recipes saved" value={n(c.data.total)} sub={`${n(c.data.new7)} this week`} />
                  <Stat label="Shared this week" value={n(c.data.shares7)} />
                </div>
                <MiniStat label="Public recipes" value={c.data.isPublic} />
                <MiniStat label="Locked after a downgrade" value={c.data.locked} />
                <MiniStat label="Friendships" value={c.data.friendships} />
                <MiniStat label="Pending friend requests" value={c.data.pendingRequests} />
                <MiniStat label="Requests waiting on an upgrade" value={c.data.gatedRequests} />
              </>
            )}
          </Section>
        </div>

        <p className="text-xs text-moss text-center pt-2">
          Only admins can open this page. Error logs are kept for 30 days once a TTL policy is set on <code>errorLogs.expireAt</code>.
        </p>
      </div>
    </main>
  );
}
