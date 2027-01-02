'use client';

import { useCallback, useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { HoldOpeningScreen } from '@/app/components/OpeningScreen';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  FiActivity, FiAlertOctagon, FiBarChart2, FiAlertTriangle, FiArrowDownRight, FiArrowLeft, FiArrowUpRight,
  FiBookOpen, FiCheckCircle, FiMinus, FiCpu, FiChevronDown, FiCreditCard, FiExternalLink, FiFlag, FiGrid, FiHelpCircle,
  FiRefreshCw, FiShield, FiStar, FiTrendingUp, FiUserPlus, FiUsers, FiXCircle, FiZap,
} from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import Logo from '@/app/components/Logo';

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
interface Service { name: string; purpose: string; ok: boolean; ms: number | null; error: string | null; keyOnly?: boolean; off?: boolean }
interface Check { id: string; label: string; status: Status; detail: string; items?: string[]; hidden?: boolean }
interface AiSpend {
  today: number; d7: number; d30: number; calls30: number; input30: number; output30: number; truncated: boolean;
  byFeature: Record<string, { calls: number; cost: number }>;
  peakDay: [string, number] | null;
  topUsers: { uid: string; name: string | null; calls: number; cost: number }[];
  limits: { importsPerDay: number; scansPerDay: number };
}
interface Dashboard {
  generatedAt: number;
  deploy: { env: string; branch: string | null; commit: string | null; commitMessage: string | null; region: string | null; nextVersion: string };
  members: Part<Members>; content: Part<Content>; activity: Part<Activity>;
  errors: Part<Errors>; services: Part<Service[]>; security: Part<Check[]>; ai: Part<AiSpend>;
  /** How many are waiting. */
  reports: Part<number>;
}

/* ---------- Helpers ---------- */

const nf = new Intl.NumberFormat('en-CA');
const n = (v: number) => nf.format(v);
/** Dollars, with more decimals for the tiny amounts a single call costs. */
const usd = (v: number) => (v > 0 && v < 0.01 ? `$${v.toFixed(4)}` : `$${v.toFixed(2)}`);
const FEATURE_LABELS: Record<string, string> = {
  import: 'Link imports', paste: 'Pasted text', tiktok: 'TikTok captions', scan: 'Photo scans',
};
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

function ago(ms: number | null) {
  if (!ms) return 'unknown';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ms).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
}

const initials = (name: string | null, email: string | null) =>
  (name || email || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('');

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

const EVENT_ICONS: Record<string, { icon: ComponentType<{ className?: string }>; tone: string }> = {
  upgrade_modal_opened:     { icon: FiZap,           tone: 'bg-butter text-spruce' },
  checkout_started:         { icon: FiCreditCard,    tone: 'bg-pistachio-soft text-garden' },
  subscription_activated:   { icon: FiStar,          tone: 'bg-garden text-white' },
  subscription_reactivated: { icon: FiStar,          tone: 'bg-garden text-white' },
  subscription_cancelled:   { icon: FiXCircle,       tone: 'bg-paprika/10 text-paprika-deep' },
  recipe_limit_reached:     { icon: FiBookOpen,      tone: 'bg-pistachio-soft text-garden' },
  account_deleted:          { icon: FiAlertTriangle, tone: 'bg-paprika/10 text-paprika-deep' },
};

const STATUS: Record<Status, { icon: ReactNode; label: string; text: string; bg: string }> = {
  ok:      { icon: <FiCheckCircle aria-hidden />,   label: 'OK',      text: 'text-garden',       bg: 'bg-pistachio-soft' },
  warn:    { icon: <FiAlertTriangle aria-hidden />, label: 'Check',   text: 'text-paprika-deep', bg: 'bg-butter/70' },
  fail:    { icon: <FiXCircle aria-hidden />,       label: 'Fix',     text: 'text-paprika-deep', bg: 'bg-paprika/10' },
  unknown: { icon: <FiHelpCircle aria-hidden />,    label: 'Unknown', text: 'text-moss',         bg: 'bg-mint' },
};

const TIER_BADGE: Record<string, string> = {
  Pro: 'bg-garden text-white',
  'Beta Tester': 'bg-lemon text-spruce',
  Free: 'bg-mint text-moss border border-spruce/15',
};

/* ---------- Building blocks ---------- */

function Card({ id, title, action, children, className = '', delay = 0 }: {
  id?: string; title?: string; action?: ReactNode; children: ReactNode; className?: string; delay?: number;
}) {
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className={`scroll-mt-28 bg-white rounded-2xl shadow-sm border border-spruce/10 p-5 sm:p-6 ${className}`}
    >
      {title && (
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-sans text-base font-extrabold text-spruce">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </motion.section>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-mint border border-spruce/10 px-3 py-1 text-xs font-bold text-moss whitespace-nowrap">{children}</span>;
}

function PartError({ error }: { error: string }) {
  return <p className="text-sm text-paprika-deep">Couldn&apos;t load this part: {error}</p>;
}

function Delta({ value, suffix }: { value: number; suffix: string }) {
  if (value === 0) return <span className="text-moss">No change {suffix}</span>;
  const up = value > 0;
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-flex items-center gap-0.5 font-bold ${up ? 'text-garden' : 'text-paprika-deep'}`}>
        {up ? <FiArrowUpRight aria-hidden /> : <FiArrowDownRight aria-hidden />}
        {up ? '+' : ''}{value}
      </span>
      <span className="text-moss">{suffix}</span>
    </span>
  );
}

function Kpi({ icon: Icon, label, value, foot, bar, delay }: {
  icon: ComponentType<{ className?: string }>; label: string; value: string; foot: ReactNode;
  bar?: number; delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="bg-white rounded-2xl shadow-sm border border-spruce/10 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-pistachio-soft text-garden flex items-center justify-center">
          <Icon className="h-5 w-5" />
        </div>
        {bar !== undefined && <span className="text-xs font-bold text-moss tabular-nums">{bar}%</span>}
      </div>
      <div className="mt-4 text-2xl sm:text-3xl font-extrabold text-spruce tabular-nums leading-none">{value}</div>
      <div className="mt-1.5 text-sm text-moss">{label}</div>
      {bar !== undefined && (
        <div className="mt-3 h-1.5 rounded-full bg-mint overflow-hidden" aria-hidden>
          <div className="h-full rounded-full bg-garden" style={{ width: `${Math.min(100, bar)}%` }} />
        </div>
      )}
      <div className="mt-3 pt-3 border-t border-spruce/10 text-xs">{foot}</div>
    </motion.div>
  );
}

function StatusPill({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${s.bg} ${s.text}`}>
      {s.icon}{s.label}
    </span>
  );
}

function Row({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 border-b border-spruce/10 last:border-0">
      <span className="text-sm text-moss">{label}</span>
      <span className={`text-sm font-extrabold tabular-nums ${warn && value > 0 ? 'text-paprika-deep' : 'text-spruce'}`}>{n(value)}</span>
    </div>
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
  const H = 220;

  if (!times.length) {
    return (
      <div className="h-[220px] rounded-xl bg-mint border border-dashed border-spruce/15 flex items-center justify-center text-sm text-moss">
        No signups in the last 30 days.
      </div>
    );
  }

  return (
    <figure>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        {/* Recessive gridlines at the top, middle and base */}
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none" aria-hidden>
          {[max, Math.round(max / 2), 0].map((v, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-5 text-right text-[10px] text-moss tabular-nums">{v}</span>
              <div className={`flex-1 border-t ${i === 2 ? 'border-spruce/25' : 'border-dashed border-spruce/10'}`} />
            </div>
          ))}
        </div>
        <div className="relative flex items-end gap-[2px] pl-7" style={{ height: H }}>
          {days.map((d, i) => (
            <div
              key={i}
              className="flex-1 h-full flex items-end cursor-default outline-none"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              tabIndex={0}
              aria-label={`${d.label}: ${d.count} signups`}
            >
              <div
                className={`w-full rounded-t-[4px] transition-colors ${hover === i ? 'bg-spruce' : 'bg-garden'}`}
                style={{ height: d.count ? Math.max(4, (d.count / max) * H) : 0 }}
              />
            </div>
          ))}
        </div>
        {hover !== null && (
          <div
            className="absolute top-0 -translate-y-full -translate-x-1/2 rounded-lg bg-spruce text-white text-xs px-2.5 py-1.5 whitespace-nowrap pointer-events-none shadow-sm"
            style={{ left: `calc(1.75rem + (100% - 1.75rem) * ${(hover + 0.5) / days.length})` }}
          >
            <span className="font-bold">{days[hover].count}</span> on {days[hover].label}
          </div>
        )}
      </div>
      <figcaption className="flex justify-between text-xs text-moss mt-2 pl-7">
        <span>{days[0].label}</span>
        <span>{days[15].label}</span>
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
        <span className={`mt-0.5 h-7 w-7 shrink-0 rounded-lg flex items-center justify-center ${warn ? 'bg-butter/70 text-paprika-deep' : 'bg-paprika/10 text-paprika-deep'}`}>
          {warn ? <FiAlertTriangle aria-label="Warning" /> : <FiXCircle aria-label="Error" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-spruce break-words">{log.message}</span>
          <span className="block text-xs text-moss mt-0.5">
            {log.source}{log.path ? ` · ${log.method ? `${log.method} ` : ''}${log.path}` : ''}
          </span>
        </span>
        <span className="text-xs text-moss whitespace-nowrap mt-1">{ago(log.at)}</span>
        <FiChevronDown className={`mt-1 shrink-0 text-moss transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="pb-4 pl-10 space-y-2 text-xs text-moss">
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

/* ---------- Navigation ---------- */

const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: FiGrid },
  { id: 'security', label: 'Security', icon: FiShield },
  { id: 'upgrades', label: 'Upgrades', icon: FiTrendingUp },
  { id: 'recipes', label: 'Recipes', icon: FiBookOpen },
  { id: 'ai', label: 'AI spend', icon: FiCpu },
  { id: 'errors', label: 'Errors', icon: FiAlertOctagon },
  { id: 'members', label: 'Members', icon: FiUsers },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

// Google won't load inside another page, so this opens in a new tab, on the last property viewed.
const ANALYTICS_URL = 'https://analytics.google.com/analytics/web/';

const TOOLS = [
  { href: '/admin/reports', label: 'Reports', icon: FiFlag },
  ...(process.env.NODE_ENV === 'development' ? [{ href: '/admin/test-subscription', label: 'Test plans', icon: FiCreditCard }] : []),
];

/** The section nearest the top of the screen, for the sidebar highlight. */
function useActiveSection(ready: boolean) {
  const [active, setActive] = useState<SectionId>('overview');
  useEffect(() => {
    if (!ready) return;
    const els = SECTIONS.map(s => document.getElementById(s.id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(entries => {
      const visible = entries.filter(en => en.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id as SectionId);
    }, { rootMargin: '-80px 0px -60% 0px' });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [ready]);
  return active;
}

function Sidebar({ active, badges, reports }: { active: SectionId; badges: Partial<Record<SectionId, number>>; reports: number }) {
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col bg-spruce text-white">
      <div className="px-6 pt-7 pb-6 flex items-center gap-3">
        <Logo className="h-[34px] w-auto" variant="reversed" />
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-white/80">Admin</span>
      </div>
      <nav className="flex-1 px-3 space-y-6 overflow-y-auto" aria-label="Admin">
        <div>
          <div className="px-3 mb-2 text-xs font-bold text-white/50">Dashboard</div>
          <ul className="space-y-1">
            {SECTIONS.map(({ id, label, icon: Icon }) => {
              const on = active === id;
              const badge = badges[id];
              return (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    aria-current={on ? 'true' : undefined}
                    className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition-colors ${on ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'}`}
                  >
                    {on && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-lemon" aria-hidden />}
                    <Icon className="h-4 w-4" aria-hidden />
                    <span className="flex-1">{label}</span>
                    {!!badge && <span className="rounded-full bg-paprika px-2 text-xs font-extrabold text-white tabular-nums">{badge}</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <div className="px-3 mb-2 text-xs font-bold text-white/50">Tools</div>
          <ul className="space-y-1">
            <li>
              <a href={ANALYTICS_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-white/70 hover:bg-white/5 hover:text-white transition-colors">
                <FiBarChart2 className="h-4 w-4" aria-hidden />
                <span className="flex-1">Google Analytics<span className="sr-only"> (opens in a new tab)</span></span>
                <FiExternalLink className="h-3.5 w-3.5 text-white/50" aria-hidden />
              </a>
            </li>
            {TOOLS.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-white/70 hover:bg-white/5 hover:text-white transition-colors">
                  <Icon className="h-4 w-4" aria-hidden />
                  <span className="flex-1">{label}</span>
                  {href === '/admin/reports' && reports > 0 && <span className="rounded-full bg-paprika-deep px-2 text-xs font-extrabold text-white tabular-nums">{reports}<span className="sr-only"> waiting</span></span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <div className="p-3 border-t border-white/10">
        <Link href="/recipes" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-white/70 hover:bg-white/5 hover:text-white transition-colors">
          <FiArrowLeft className="h-4 w-4" aria-hidden /> Back to Syft
        </Link>
      </div>
    </aside>
  );
}

/* ---------- Page ---------- */

export default function AdminDashboardPage() {
  const { user, userProfile, loading: authLoading } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'denied'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [, setTick] = useState(0);
  const [hideError, setHideError] = useState(false);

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

  // Fresh numbers every 5 minutes while the tab is open, and keep "Updated 2m ago" current.
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 5 * 60_000);
    const tick = setInterval(() => setTick(t => t + 1), 30_000);
    return () => { clearInterval(id); clearInterval(tick); };
  }, [load]);

  const setHidden = async (check: Check, hidden: boolean) => {
    if (!user) return;
    const apply = (value: boolean) => setData(d => d && { ...d, security: { ...d.security, data: d.security.data?.map(x => (x.id === check.id ? { ...x, hidden: value } : x)) ?? null } });
    setHideError(false);
    apply(hidden);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/hide-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: check.id, hidden, items: check.items ?? [] }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      apply(!hidden);
      setHideError(true);
    }
  };

  const active = useActiveSection(state === 'ready');

  // Anyone who isn't an admin gets the site's normal 404, with nothing to say a page is here.
  // A failed first load does the same, so an error can't give it away either.
  if (state === 'denied') notFound();

  // The same opening screen as every page until the server says yes, so the page gives nothing away while it checks.
  if (state !== 'ready' || !data) return <HoldOpeningScreen />;

  const { members: m, content: c, activity: a, errors: e, services: s, security: sec, ai, deploy } = data;
  const checks = (sec.data ?? []).filter(x => !x.hidden);
  const hiddenChecks = (sec.data ?? []).filter(x => x.hidden);
  const okChecks = checks.filter(x => x.status === 'ok').length;
  const failing = checks.filter(x => x.status === 'fail').length;
  const warning = checks.filter(x => x.status === 'warn').length;
  const services = s.data ?? [];
  const servicesOn = services.filter(x => !x.off);
  const servicesDown = servicesOn.filter(x => !x.ok).length;
  const counts = a.data?.counts ?? {};
  const c7 = (t: string) => counts[t]?.d7 ?? 0;
  const c30 = (t: string) => counts[t]?.d30 ?? 0;
  const errors24 = e.data?.last24h ?? 0;
  const reports = data.reports.data ?? 0;
  const allClear = failing === 0 && warning === 0 && servicesDown === 0 && errors24 === 0 && reports === 0 && !data.reports.error;
  const name = userProfile?.displayName || user?.displayName || 'Admin';
  const envLabel = deploy.env === 'production' ? 'Production' : deploy.env === 'preview' ? 'Staging' : 'Local';

  const funnel = [
    { key: 'upgrade_modal_opened', label: 'Saw an upgrade prompt' },
    { key: 'checkout_started', label: 'Started checkout' },
    { key: 'subscription_activated', label: 'Subscribed' },
  ];
  const funnelMax = Math.max(1, ...funnel.map(f => c30(f.key)));

  return (
    <div className="min-h-screen bg-mint">
      <Sidebar active={active} badges={{ security: failing + warning, errors: errors24 }} reports={reports} />

      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-mint/85 backdrop-blur border-b border-spruce/10">
          <div className="px-4 sm:px-8 h-16 flex items-center gap-4">
            <Link href="/recipes" className="lg:hidden" aria-label="Back to Syft">
              <Logo className="h-[26px] w-auto" />
            </Link>
            <div className="hidden sm:flex items-center gap-2 text-sm text-moss">
              <span>Admin</span><span aria-hidden>›</span><span className="font-bold text-spruce">Dashboard</span>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <span className="hidden md:inline text-xs text-moss">Updated {ago(data.generatedAt)}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-spruce/10 px-3 py-1 text-xs font-bold text-spruce">
                <span className={`h-2 w-2 rounded-full ${deploy.env === 'production' ? 'bg-garden' : 'bg-lemon'}`} aria-hidden />
                {envLabel}
              </span>
              <button
                onClick={load}
                disabled={refreshing}
                aria-label="Refresh"
                className="h-9 w-9 rounded-full bg-white border border-spruce/10 text-spruce hover:border-garden hover:text-garden flex items-center justify-center transition-colors disabled:opacity-60"
              >
                <FiRefreshCw className={refreshing ? 'animate-spin' : ''} aria-hidden />
              </button>
              <div className="flex items-center gap-2 pl-2 sm:border-l sm:border-spruce/10 sm:ml-1">
                {user?.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.photoURL} alt="" className="h-9 w-9 rounded-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="h-9 w-9 rounded-full bg-garden text-white text-xs font-extrabold flex items-center justify-center">{initials(name, null)}</span>
                )}
                <span className="hidden sm:block text-sm font-bold text-spruce">{name}</span>
              </div>
            </div>
          </div>
          {/* Section links on small screens */}
          <nav className="lg:hidden relative flex gap-2 overflow-x-auto hide-scrollbar px-4 sm:px-8 pb-3" aria-label="Admin">
            {SECTIONS.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className={`rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap ${active === id ? 'bg-spruce text-white' : 'bg-white border border-spruce/10 text-moss'}`}>
                {label}
              </a>
            ))}
            <Link href="/admin/reports" className="rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap bg-white border border-spruce/10 text-moss">
              Reports{reports > 0 && ` (${reports})`}
            </Link>
            <a href={ANALYTICS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap bg-white border border-spruce/10 text-moss">
              Google Analytics<span className="sr-only"> (opens in a new tab)</span><FiExternalLink aria-hidden />
            </a>
          </nav>
        </header>

        <main className="px-4 sm:px-8 py-6 sm:py-8 space-y-6 max-w-[1400px]">
          <div id="overview" className="scroll-mt-28 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div>
              <h1 className="text-3xl sm:text-4xl">Hi, {name.split(' ')[0]}.</h1>
              <p className="text-moss mt-1">
                {reports > 0 && <Link href="/admin/reports" className="font-bold text-paprika-deep underline underline-offset-4">{reports} report{reports === 1 ? '' : 's'} waiting</Link>}
                {reports > 0 && (failing + warning + servicesDown + errors24 > 0) && ' · '}
                {allClear ? 'All clear. Nothing needs you right now.' : [
                  failing && `${failing} check${failing === 1 ? '' : 's'} failing`,
                  warning && `${warning} to look at`,
                  servicesDown && `${servicesDown} service${servicesDown === 1 ? '' : 's'} down`,
                  errors24 && `${errors24} error${errors24 === 1 ? '' : 's'} today`,
                ].filter(Boolean).join(' · ')}{data.reports.error && ' Reports couldn’t be counted.'}
              </p>
            </div>
            <p className="text-xs text-moss">
              {deploy.branch ?? 'local'}{deploy.commit ? ` @ ${deploy.commit}` : ''} · Next.js {deploy.nextVersion}
            </p>
          </div>

          {/* KPIs */}
          {m.error || !m.data ? <Card><PartError error={m.error ?? 'No data'} /></Card> : (
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-6">
              <Kpi icon={FiUsers} label="Total accounts" value={n(m.data.total)} delay={0}
                foot={<span className="text-moss"><b className="text-spruce">{n(m.data.new30)}</b> joined in the last 30 days</span>} />
              <Kpi icon={FiUserPlus} label="New this week" value={n(m.data.new7)} delay={0.05}
                foot={<Delta value={m.data.new7 - m.data.newPrev7} suffix="vs last week" />} />
              <Kpi icon={FiStar} label="Pro accounts" value={n(m.data.pro)} delay={0.1} bar={pct(m.data.pro, m.data.total)}
                foot={<span className="text-moss"><b className="text-spruce">{n(m.data.beta)}</b> beta testers on top</span>} />
              <Kpi icon={FiActivity} label="Active this week" value={n(m.data.active7)} delay={0.15} bar={pct(m.data.active7, m.data.total)}
                foot={<span className="text-moss"><b className="text-spruce">{n(m.data.active30)}</b> in the last 30 days</span>} />
            </div>
          )}

          {/* Signups + site health */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
            <Card title="Signups" className="xl:col-span-2 flex flex-col" delay={0.1} action={<Chip>Last 30 days</Chip>}>
              {m.data ? (
                <div className="flex-1 flex flex-col">
                  <div className="flex flex-wrap gap-x-8 gap-y-2 mb-6">
                    {([['Today', m.data.newToday], ['This week', m.data.new7], ['30 days', m.data.new30]] as const).map(([label, v]) => (
                      <div key={label}>
                        <div className="text-2xl font-extrabold text-spruce tabular-nums">{n(v)}</div>
                        <div className="text-xs text-moss">{label}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex-1 flex flex-col justify-center">
                    <SignupChart times={m.data.signupTimes} />
                  </div>
                  <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-spruce/10">
                    {([
                      ['Sign in with Google', `${pct(m.data.google, m.data.total)}%`],
                      ['Sign in with email', `${pct(m.data.password, m.data.total)}%`],
                      ['Never verified', n(m.data.unverified)],
                    ] as const).map(([label, v]) => (
                      <div key={label}>
                        <div className="text-lg font-extrabold text-spruce tabular-nums">{v}</div>
                        <div className="text-xs text-moss">{label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : <PartError error={m.error ?? 'No data'} />}
            </Card>

            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="bg-spruce text-white rounded-2xl shadow-sm p-5 sm:p-6"
            >
              <h2 className="font-sans text-base font-extrabold text-white mb-5">Site health</h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { v: `${okChecks}/${checks.length}`, l: 'Checks OK', hot: false },
                  { v: String(failing + warning), l: 'Need a look', hot: failing + warning > 0 },
                  { v: `${servicesOn.length - servicesDown}/${servicesOn.length}`, l: 'Services up', hot: servicesDown > 0 },
                  { v: String(errors24), l: 'Errors today', hot: errors24 > 0 },
                ].map(b => (
                  <div key={b.l} className="rounded-xl border border-white/15 p-4 text-center">
                    <div className={`text-2xl font-extrabold tabular-nums ${b.hot ? 'text-lemon' : 'text-white'}`}>{b.v}</div>
                    <div className="text-xs text-white/70 mt-1">{b.l}</div>
                  </div>
                ))}
              </div>
              <h3 className="font-sans text-sm font-extrabold text-white mt-6 mb-2">Services</h3>
              {s.error ? <p className="text-sm text-lemon">{s.error}</p> : (
                <ul>
                  {services.map(svc => (
                    <li key={svc.name} className="flex items-center gap-3 py-2 border-b border-white/10 last:border-0">
                      <span className={`h-6 w-6 shrink-0 rounded-full flex items-center justify-center ${svc.off ? 'bg-white/10 text-white/60' : svc.ok ? 'bg-white/10 text-pistachio' : 'bg-paprika text-white'}`}>
                        {svc.off ? <FiMinus className="h-3.5 w-3.5" aria-label="Off" /> : svc.ok ? <FiCheckCircle className="h-3.5 w-3.5" aria-label="Up" /> : <FiXCircle className="h-3.5 w-3.5" aria-label="Down" />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold">{svc.name} <span className="font-normal text-white/60">· {svc.purpose}</span></span>
                        {svc.error && <span className="block text-xs text-lemon break-words">{svc.error}</span>}
                      </span>
                      <span className="text-xs text-white/60 tabular-nums whitespace-nowrap">
                        {svc.off ? 'Off on staging' : svc.keyOnly ? (svc.ok ? 'Key set' : '') : svc.ok && svc.ms !== null ? `${svc.ms} ms` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </motion.section>
          </div>

          {/* Security, upgrades, recipes */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
            <Card id="security" title="Security checks" delay={0.15} action={sec.data ? <Chip>{okChecks} of {checks.length} OK</Chip> : undefined}>
              {sec.error || !sec.data ? <PartError error={sec.error ?? 'No data'} /> : (
                <ul className="space-y-2">
                  {[...checks].sort((x, y) => ['fail', 'warn', 'unknown', 'ok'].indexOf(x.status) - ['fail', 'warn', 'unknown', 'ok'].indexOf(y.status)).map(ch => (
                    <li key={ch.id} className={`rounded-xl px-3 py-2.5 ${ch.status === 'ok' ? '' : 'bg-mint border border-spruce/10'}`}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-bold text-spruce">{ch.label}</span>
                        <StatusPill status={ch.status} />
                      </div>
                      {ch.status !== 'ok' && <p className="text-xs text-moss mt-1 break-words">{ch.detail}</p>}
                      {ch.status === 'warn' && (
                        <button type="button" onClick={() => setHidden(ch, true)} aria-label={`Hide: ${ch.label}`} className="mt-1 py-1 text-xs font-bold text-garden hover:underline">Hide</button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {hideError && <p role="alert" className="mt-3 text-xs text-paprika-deep">That didn&apos;t save. Try again?</p>}
              {hiddenChecks.length > 0 && (
                <details className="mt-4 border-t border-spruce/10 pt-3">
                  <summary className="cursor-pointer text-xs font-bold text-moss">{hiddenChecks.length} hidden</summary>
                  <ul className="mt-2 space-y-2">
                    {hiddenChecks.map(ch => (
                      <li key={ch.id} className="px-3 py-1.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm text-moss">{ch.label}</span>
                          <button type="button" onClick={() => setHidden(ch, false)} aria-label={`Show again: ${ch.label}`} className="shrink-0 py-1 text-xs font-bold text-garden hover:underline">Show again</button>
                        </div>
                        <p className="text-xs text-moss/80 break-words">{ch.detail}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Card>

            <div className="space-y-4 sm:space-y-6">
            <Card id="upgrades" title="Upgrades" delay={0.2} action={<Chip>Last 30 days</Chip>}>
              {a.error || !a.data ? <PartError error={a.error ?? 'No data'} /> : (
                <>
                  <ul className="space-y-4">
                    {funnel.map(f => (
                      <li key={f.key}>
                        <div className="flex items-baseline justify-between text-sm mb-1.5">
                          <span className="text-spruce font-bold">{f.label}</span>
                          <span className="tabular-nums">
                            <b className="text-spruce">{n(c30(f.key))}</b>
                            <span className="text-moss text-xs"> · {n(c7(f.key))} this week</span>
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-mint overflow-hidden" aria-hidden>
                          <div className="h-full rounded-full bg-garden" style={{ width: `${(c30(f.key) / funnelMax) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-moss mt-4">
                    {c30('checkout_started')
                      ? `${pct(c30('subscription_activated'), c30('checkout_started'))}% of checkouts became a subscription.`
                      : 'No checkouts yet this month.'}
                  </p>
                  <div className="grid grid-cols-2 gap-3 mt-5">
                    {([
                      ['subscription_reactivated', 'Resubscribed'], ['subscription_cancelled', 'Cancelled'],
                      ['recipe_limit_reached', 'Hit the limit'], ['account_deleted', 'Deleted account'],
                    ] as const).map(([k, l]) => (
                      <div key={k} className="rounded-xl border border-spruce/10 p-3 text-center">
                        <div className="text-xl font-extrabold text-spruce tabular-nums">{n(c30(k))}</div>
                        <div className="text-xs text-moss">{l}</div>
                      </div>
                    ))}
                  </div>
                  {m.data && (m.data.pastDue > 0 || m.data.cancelling > 0) && (
                    <p className="text-xs text-paprika-deep font-bold mt-4">
                      {m.data.pastDue} past due · {m.data.cancelling} cancelling at period end
                    </p>
                  )}
                </>
              )}
            </Card>

            <Card id="recipes" title="Recipes and sharing" delay={0.25}>
              {c.error || !c.data ? <PartError error={c.error ?? 'No data'} /> : (
                <>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div className="rounded-xl bg-pistachio-soft p-4">
                      <div className="text-2xl font-extrabold text-spruce tabular-nums">{n(c.data.total)}</div>
                      <div className="text-xs text-moss">Recipes saved</div>
                      <div className="text-xs font-bold text-garden mt-1">+{n(c.data.new7)} this week</div>
                    </div>
                    <div className="rounded-xl bg-butter/60 p-4">
                      <div className="text-2xl font-extrabold text-spruce tabular-nums">{n(c.data.shares7)}</div>
                      <div className="text-xs text-moss">Shared this week</div>
                    </div>
                  </div>
                  <Row label="Public recipes" value={c.data.isPublic} />
                  <Row label="Locked after a downgrade" value={c.data.locked} />
                  <Row label="Friendships" value={c.data.friendships} />
                  <Row label="Pending friend requests" value={c.data.pendingRequests} />
                  <Row label="Requests waiting on an upgrade" value={c.data.gatedRequests} />
                </>
              )}
            </Card>
            </div>

            <div className="space-y-4 sm:space-y-6">
            <Card id="ai" title="AI spend" delay={0.25} action={<Chip>Haiku 5.5</Chip>}>
              {ai.error || !ai.data ? <PartError error={ai.error ?? 'No data'} /> : (
                <>
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    {([['Today', ai.data.today], ['7 days', ai.data.d7], ['30 days', ai.data.d30]] as const).map(([l, v]) => (
                      <div key={l} className="rounded-xl bg-pistachio-soft p-3 text-center">
                        <div className="text-lg font-extrabold text-spruce tabular-nums">{usd(v)}</div>
                        <div className="text-xs text-moss">{l}</div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-moss mb-3">
                    {n(ai.data.calls30)} call{ai.data.calls30 === 1 ? '' : 's'} in 30 days
                    {ai.data.calls30 > 0 && <> · {usd(ai.data.d30 / ai.data.calls30)} each on average</>}
                    {ai.data.peakDay && ai.data.peakDay[1] > 0 && <> · busiest day {usd(ai.data.peakDay[1])}</>}
                  </p>
                  {Object.keys(FEATURE_LABELS).map(k => {
                    const f = ai.data!.byFeature[k] ?? { calls: 0, cost: 0 };
                    return (
                      <div key={k} className="flex items-center justify-between gap-3 py-2 border-b border-spruce/10 last:border-0 text-sm">
                        <span className="text-moss">{FEATURE_LABELS[k]}</span>
                        <span className="tabular-nums"><span className="text-moss text-xs">{n(f.calls)} · </span><b className="text-spruce">{usd(f.cost)}</b></span>
                      </div>
                    );
                  })}
                  {ai.data.topUsers.length > 0 && (
                    <>
                      <h3 className="font-sans text-sm font-extrabold text-spruce mt-5 mb-1">Heaviest users this week</h3>
                      <ul>
                        {ai.data.topUsers.map(u => (
                          <li key={u.uid} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                            <Link href={`/profile/${u.uid}`} className="text-spruce font-bold hover:text-garden truncate">{u.name || u.uid.slice(0, 8)}</Link>
                            <span className="tabular-nums whitespace-nowrap"><span className="text-moss text-xs">{n(u.calls)} · </span><b className="text-spruce">{usd(u.cost)}</b></span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <p className="text-xs text-moss mt-4">
                    Each person can import {ai.data.limits.importsPerDay} recipes and scan {ai.data.limits.scansPerDay} photos a day.
                    {ai.data.truncated && ' Counted the first 50,000 calls.'}
                  </p>
                </>
              )}
            </Card>

            <Card title="Recent activity" delay={0.3}>
              {a.error || !a.data ? <PartError error={a.error ?? 'No data'} /> : a.data.recent.length === 0 ? (
                <p className="text-sm text-moss">Nothing yet.</p>
              ) : (
                <ul className="space-y-3">
                  {a.data.recent.slice(0, 6).map(ev => {
                    const meta = EVENT_ICONS[ev.type] ?? { icon: FiActivity, tone: 'bg-mint text-moss' };
                    const Icon = meta.icon;
                    return (
                      <li key={ev.id} className="flex items-center gap-3">
                        <span className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${meta.tone}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="flex-1 min-w-0 text-sm font-bold text-spruce truncate">{eventLabel(ev.type)}</span>
                        <span className="text-xs text-moss whitespace-nowrap">{ago(ev.at)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
            </div>
          </div>

          {/* Errors */}
          <Card
            id="errors"
            title="Errors"
            delay={0.2}
            action={e.data ? <Chip>{n(e.data.errors7d)} errors · {n(e.data.last7d - e.data.errors7d)} warnings this week</Chip> : undefined}
          >
            {e.error || !e.data ? <PartError error={e.error ?? 'No data'} /> : e.data.recent.length === 0 ? (
              <div className="rounded-xl bg-pistachio-soft p-6 text-center">
                <FiCheckCircle className="mx-auto h-6 w-6 text-garden" aria-hidden />
                <p className="text-sm font-bold text-spruce mt-2">No errors logged.</p>
                <p className="text-xs text-moss mt-1">Server errors and crashes people hit in the browser show up here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.5fr] gap-6">
                <div>
                  <h3 className="font-sans text-sm font-extrabold text-spruce mb-3">Most common this week</h3>
                  {e.data.top.length === 0 ? <p className="text-sm text-moss">None this week.</p> : (
                    <ul className="space-y-2">
                      {e.data.top.map((g, i) => (
                        <li key={i} className="rounded-xl bg-mint border border-spruce/10 p-3">
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-sm text-spruce font-bold break-words min-w-0">{g.message}</span>
                            <span className="shrink-0 rounded-full bg-spruce px-2 text-xs font-extrabold text-white tabular-nums">×{g.count}</span>
                          </div>
                          <div className="text-xs text-moss mt-1">{g.source}{g.level === 'warn' ? ' · warning' : ''} · last {ago(g.last)}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="font-sans text-sm font-extrabold text-spruce mb-1">Latest</h3>
                  <ul className="max-h-[520px] overflow-y-auto pr-1">
                    {e.data.recent.map(log => <ErrorRow key={log.id} log={log} />)}
                  </ul>
                </div>
              </div>
            )}
          </Card>

          {/* Members */}
            <Card id="members" title="Newest members" delay={0.25}
              action={m.data ? <Chip>{n(m.data.google)} Google · {n(m.data.password)} email</Chip> : undefined}>
              {m.error || !m.data ? <PartError error={m.error ?? 'No data'} /> : (
                <>
                  <div className="overflow-x-auto -mx-5 sm:-mx-6">
                    <table className="w-full text-sm min-w-[600px]">
                      <thead>
                        <tr className="text-left text-xs text-moss bg-mint">
                          <th className="font-bold py-2.5 pl-5 sm:pl-6 pr-4">Member</th>
                          <th className="font-bold py-2.5 pr-4">Plan</th>
                          <th className="font-bold py-2.5 pr-4">Sign-in</th>
                          <th className="font-bold py-2.5 pr-5 sm:pr-6 text-right">Joined</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.data.newest.map(u => (
                          <tr key={u.uid} className="border-b border-spruce/10 last:border-0">
                            <td className="py-3 pl-5 sm:pl-6 pr-4">
                              <Link href={`/profile/${u.uid}`} className="flex items-center gap-3 group">
                                <span className="h-9 w-9 shrink-0 rounded-full bg-pistachio text-spruce text-xs font-extrabold flex items-center justify-center">
                                  {initials(u.name, u.email)}
                                </span>
                                <span className="min-w-0">
                                  <span className="block font-bold text-spruce group-hover:text-garden">{u.name || 'No name'}</span>
                                  <span className="block text-xs text-moss truncate max-w-[240px]">{u.email ?? '–'}</span>
                                </span>
                              </Link>
                            </td>
                            <td className="py-3 pr-4">
                              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${TIER_BADGE[u.tier] ?? 'bg-paprika/10 text-paprika-deep'}`}>{u.tier}</span>
                            </td>
                            <td className="py-3 pr-4 text-moss whitespace-nowrap">
                              {u.provider}
                              {u.provider === 'Email' && !u.verified && <span className="ml-1.5 text-xs font-bold text-paprika-deep">unverified</span>}
                            </td>
                            <td className="py-3 pr-5 sm:pr-6 text-moss whitespace-nowrap text-right">{ago(u.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-4">
                    {m.data.unverified > 0 && <Chip>{n(m.data.unverified)} unverified</Chip>}
                    {m.data.total - m.data.profiles > 0 && <Chip>{n(m.data.total - m.data.profiles)} without a profile</Chip>}
                    {m.data.disabled > 0 && <Chip>{n(m.data.disabled)} disabled</Chip>}
                    {m.data.truncated && <Chip>Counted the first 20,000</Chip>}
                  </div>
                </>
              )}
            </Card>

          <p className="text-xs text-moss text-center pb-4">
            Error logs are kept for 30 days once a TTL policy is set on <code>errorLogs.expireAt</code>.
          </p>
        </main>
      </div>
    </div>
  );
}
