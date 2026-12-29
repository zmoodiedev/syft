import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { Timestamp } from 'firebase-admin/firestore';
import { getSecurityRules } from 'firebase-admin/security-rules';
import type { UserRecord } from 'firebase-admin/auth';
import { version as nextVersion } from 'next/package.json';
import { auth, db } from '@/lib/firebase-admin';
import { requireAdmin } from '@/lib/admin-auth';
import { reportError } from '@/lib/error-log';
import { HIDDEN_CHECKS_DOC, isHidden, type HiddenChecks } from '@/lib/hidden-checks';
import { IMPORTS_PER_DAY, SCANS_PER_DAY } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The oldest Next.js 15 release with the fixes from the December 2026 security review.
const MIN_SAFE_NEXT = '15.5.31';
// Stop paging through Auth users past this. Plenty for now; move to a counter doc later.
const MAX_AUTH_USERS = 20_000;

const DAY = 86_400_000;

type Status = 'ok' | 'warn' | 'fail' | 'unknown';
/** items: what a check found, so a hidden one comes back when there's something new (lib/hidden-checks.ts). */
interface Check { id: string; label: string; status: Status; detail: string; items?: string[]; hidden?: boolean }

function semverAtLeast(v: string, min: string) {
  const a = v.split(/[.-]/).map(Number);
  const b = min.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) !== b[i]) return (a[i] || 0) > b[i];
  }
  return true;
}

/** Runs fn, turning a throw or a slow answer into an error. */
async function timed<T>(fn: () => Promise<T>, ms = 5000): Promise<{ ms: number; value?: T; error?: string }> {
  const start = Date.now();
  try {
    const value = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`No answer after ${ms / 1000}s`)), ms)),
    ]);
    return { ms: Date.now() - start, value };
  } catch (err) {
    return { ms: Date.now() - start, error: err instanceof Error ? err.message.slice(0, 200) : 'Failed' };
  }
}

async function count(q: FirebaseFirestore.Query) {
  return (await q.count().get()).data().count;
}

async function listAllAuthUsers() {
  const users: UserRecord[] = [];
  let pageToken: string | undefined;
  do {
    const page = await auth.listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken && users.length < MAX_AUTH_USERS);
  return { users, truncated: !!pageToken };
}

const ts = (d: Date) => Timestamp.fromDate(d);
const toMs = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : null);

async function members(now: number) {
  const { users, truncated } = await listAllAuthUsers();
  const created = (u: UserRecord) => Date.parse(u.metadata.creationTime);
  const lastSeen = (u: UserRecord) =>
    Math.max(Date.parse(u.metadata.lastRefreshTime ?? '') || 0, Date.parse(u.metadata.lastSignInTime ?? '') || 0);
  const isPassword = (u: UserRecord) => u.providerData.some(p => p.providerId === 'password');
  const isGoogle = (u: UserRecord) => u.providerData.some(p => p.providerId === 'google.com');

  const since = (days: number) => users.filter(u => created(u) >= now - days * DAY).length;
  const unverified = users.filter(u => isPassword(u) && !u.emailVerified);

  const usersCol = db.collection('users');
  const [profiles, pro, beta, pastDue, cancelling, admins] = await Promise.all([
    count(usersCol),
    count(usersCol.where('tier', '==', 'Pro')),
    count(usersCol.where('tier', '==', 'Beta Tester')),
    count(usersCol.where('subscriptionStatus', '==', 'past_due')),
    count(usersCol.where('cancelAtPeriodEnd', '==', true)),
    count(usersCol.where('role', '==', 'admin')),
  ]);

  // Newest 8 signups with their plan.
  const newest = [...users].sort((a, b) => created(b) - created(a)).slice(0, 8);
  const newestDocs = newest.length
    ? await db.getAll(...newest.map(u => usersCol.doc(u.uid)), { fieldMask: ['tier', 'displayName'] })
    : [];

  return {
    total: users.length,
    truncated,
    profiles,
    newToday: since(1),
    new7: since(7),
    newPrev7: users.filter(u => created(u) >= now - 14 * DAY && created(u) < now - 7 * DAY).length,
    new30: since(30),
    active7: users.filter(u => lastSeen(u) >= now - 7 * DAY).length,
    active30: users.filter(u => lastSeen(u) >= now - 30 * DAY).length,
    pro,
    beta,
    pastDue,
    cancelling,
    admins,
    unverified: unverified.length,
    unverifiedOld: unverified.filter(u => created(u) < now - 7 * DAY).length,
    disabled: users.filter(u => u.disabled).length,
    google: users.filter(isGoogle).length,
    password: users.filter(isPassword).length,
    // Raw times, so the browser can group them by its own days.
    signupTimes: users.map(created).filter(t => t >= now - 30 * DAY),
    newest: newest.map((u, i) => ({
      uid: u.uid,
      name: u.displayName || newestDocs[i]?.get('displayName') || null,
      email: u.email ?? null,
      createdAt: created(u),
      provider: isGoogle(u) ? 'Google' : isPassword(u) ? 'Email' : 'Other',
      verified: u.emailVerified,
      tier: newestDocs[i]?.get('tier') ?? (newestDocs[i]?.exists ? 'Free' : 'No profile'),
    })),
  };
}

async function content(now: number) {
  const week = ts(new Date(now - 7 * DAY));
  const recipes = db.collection('recipes');
  const [total, new7, isPublic, locked, shares7, friendships, pendingRequests, gatedRequests] = await Promise.all([
    count(recipes),
    count(recipes.where('createdAt', '>=', week)),
    count(recipes.where('visibility', '==', 'public')),
    count(recipes.where('locked', '==', true)),
    count(db.collection('sharedRecipes').where('createdAt', '>=', week)),
    count(db.collection('friendships')),
    count(db.collection('friendRequests').where('status', '==', 'pending')),
    count(db.collection('friendRequests').where('blockedByTier', '==', true)),
  ]);
  return { total, new7, isPublic, locked, shares7, friendships, pendingRequests, gatedRequests };
}

async function activity(now: number) {
  const events = db.collection('events');
  const [recentSnap, monthSnap] = await Promise.all([
    events.orderBy('timestamp', 'desc').limit(25).get(),
    events.where('timestamp', '>=', ts(new Date(now - 30 * DAY))).select('type', 'timestamp').limit(5000).get(),
  ]);
  const week = now - 7 * DAY;
  const tally: Record<string, { d7: number; d30: number }> = {};
  for (const d of monthSnap.docs) {
    const type = String(d.get('type'));
    const t = toMs(d.get('timestamp')) ?? 0;
    tally[type] ??= { d7: 0, d30: 0 };
    tally[type].d30++;
    if (t >= week) tally[type].d7++;
  }
  return {
    counts: tally,
    recent: recentSnap.docs.map(d => ({
      id: d.id,
      type: String(d.get('type')),
      userId: String(d.get('userId') ?? ''),
      at: toMs(d.get('timestamp')),
    })),
  };
}

async function errors(now: number) {
  const logs = db.collection('errorLogs');
  const [recentSnap, weekSnap, day] = await Promise.all([
    logs.orderBy('createdAt', 'desc').limit(50).get(),
    logs.where('createdAt', '>=', ts(new Date(now - 7 * DAY))).select('source', 'message', 'level', 'createdAt').limit(2000).get(),
    count(logs.where('createdAt', '>=', ts(new Date(now - DAY)))),
  ]);

  // The same error over and over is one problem: group by where and what.
  const groups = new Map<string, { source: string; message: string; level: string; count: number; last: number }>();
  for (const d of weekSnap.docs) {
    const source = String(d.get('source'));
    const message = String(d.get('message'));
    const key = `${source}\n${message}`;
    const at = toMs(d.get('createdAt')) ?? 0;
    const g = groups.get(key) ?? { source, message, level: String(d.get('level') ?? 'error'), count: 0, last: 0 };
    g.count++;
    g.last = Math.max(g.last, at);
    groups.set(key, g);
  }

  return {
    last24h: day,
    last7d: weekSnap.size,
    errors7d: weekSnap.docs.filter(d => d.get('level') !== 'warn').length,
    top: [...groups.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    recent: recentSnap.docs.map(d => ({
      id: d.id,
      source: String(d.get('source')),
      level: String(d.get('level') ?? 'error'),
      message: String(d.get('message')),
      stack: d.get('stack') ? String(d.get('stack')) : null,
      path: d.get('path') ? String(d.get('path')) : null,
      method: d.get('method') ? String(d.get('method')) : null,
      digest: d.get('digest') ? String(d.get('digest')) : null,
      userId: d.get('userId') ? String(d.get('userId')) : null,
      context: d.get('context') ?? null,
      at: toMs(d.get('createdAt')),
    })),
  };
}

async function aiSpend(now: number) {
  const snap = await db.collection('aiUsage')
    .where('createdAt', '>=', ts(new Date(now - 30 * DAY)))
    .select('feature', 'userId', 'costUsd', 'inputTokens', 'outputTokens', 'createdAt')
    .limit(50_000)
    .get();

  const startOfToday = new Date(now); startOfToday.setUTCHours(0, 0, 0, 0);
  const sum = { today: 0, d7: 0, d30: 0, calls30: 0, input30: 0, output30: 0 };
  const byFeature: Record<string, { calls: number; cost: number }> = {};
  const byUser7 = new Map<string, { calls: number; cost: number }>();
  const daily: Record<string, number> = {};

  for (const d of snap.docs) {
    const at = toMs(d.get('createdAt')) ?? now;
    const cost = Number(d.get('costUsd')) || 0;
    const feature = String(d.get('feature') ?? 'other');
    sum.d30 += cost;
    sum.calls30++;
    sum.input30 += Number(d.get('inputTokens')) || 0;
    sum.output30 += Number(d.get('outputTokens')) || 0;
    if (at >= now - 7 * DAY) {
      sum.d7 += cost;
      const uid = String(d.get('userId') ?? '');
      const u = byUser7.get(uid) ?? { calls: 0, cost: 0 };
      u.calls++; u.cost += cost;
      byUser7.set(uid, u);
    }
    if (at >= startOfToday.getTime()) sum.today += cost;
    byFeature[feature] ??= { calls: 0, cost: 0 };
    byFeature[feature].calls++;
    byFeature[feature].cost += cost;
    const day = new Date(at).toISOString().slice(0, 10);
    daily[day] = (daily[day] ?? 0) + cost;
  }

  // Heaviest users this week, to spot a script or an abused account.
  const top = [...byUser7.entries()].sort((a, b) => b[1].cost - a[1].cost).slice(0, 5);
  const topDocs = top.length
    ? await db.getAll(...top.map(([uid]) => db.collection('users').doc(uid || '_')), { fieldMask: ['displayName'] })
    : [];

  return {
    ...sum,
    truncated: snap.size >= 50_000,
    byFeature,
    // Busiest day in the last 30, as a sense of the peak.
    peakDay: Object.entries(daily).sort((a, b) => b[1] - a[1])[0] ?? null,
    topUsers: top.map(([uid, u], i) => ({ uid, name: topDocs[i]?.get('displayName') ?? null, ...u })),
    limits: { importsPerDay: IMPORTS_PER_DAY, scansPerDay: SCANS_PER_DAY },
  };
}

async function services() {
  const env = process.env;
  const [firestore, stripe, redis, cloudinary] = await Promise.all([
    timed(() => db.collection('users').limit(1).get()),
    env.STRIPE_SECRET_KEY
      ? timed(async () => (await import('@/lib/stripe')).stripe.balance.retrieve())
      : Promise.resolve({ ms: 0, error: 'STRIPE_SECRET_KEY is not set' }),
    env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
      ? timed(async () => {
          const { Redis } = await import('@upstash/redis');
          return new Redis({ url: env.UPSTASH_REDIS_REST_URL!, token: env.UPSTASH_REDIS_REST_TOKEN! }).ping();
        })
      : Promise.resolve({ ms: 0, error: 'Upstash is not set up' }),
    env.CLOUDINARY_API_SECRET
      ? timed(async () => {
          const { v2 } = await import('cloudinary');
          v2.config({
            cloud_name: env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
            api_key: env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
            api_secret: env.CLOUDINARY_API_SECRET,
          });
          return v2.api.ping();
        })
      : Promise.resolve({ ms: 0, error: 'CLOUDINARY_API_SECRET is not set' }),
  ]);

  const svc = (name: string, r: { ms: number; error?: string }, purpose: string) => ({
    name, purpose, ok: !r.error, ms: r.ms, error: r.error ?? null,
  });
  const keyOnly = (name: string, set: boolean, purpose: string) => ({
    name, purpose, ok: set, ms: null, error: set ? null : 'Key is not set', keyOnly: true,
  });

  const webPush = !!(env.VAPID_PRIVATE_KEY && env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);

  return [
    svc('Firestore', firestore, 'Database'),
    svc('Stripe', stripe, 'Payments'),
    svc('Upstash', redis, 'Rate limiting'),
    svc('Cloudinary', cloudinary, 'Images'),
    keyOnly('Anthropic', !!env.ANTHROPIC_API_KEY, 'Recipe reading'),
    keyOnly('Resend', !!env.RESEND_API_KEY, 'Email'),
    // Left off on staging on purpose: it shares the live database, so test pushes would reach real people.
    env.VERCEL_ENV === 'preview' && !webPush
      ? { name: 'Web push', purpose: 'Notifications', ok: true, ms: null, error: null, off: true }
      : keyOnly('Web push', webPush, 'Notifications'),
  ];
}

async function securityChecks(m: Awaited<ReturnType<typeof members>> | null): Promise<Check[]> {
  const env = process.env;
  const checks: Check[] = [];

  checks.push(semverAtLeast(nextVersion, MIN_SAFE_NEXT)
    ? { id: 'next', label: 'Next.js is patched', status: 'ok', detail: `Running ${nextVersion}.` }
    : { id: 'next', label: 'Next.js is patched', status: 'fail', detail: `Running ${nextVersion}. Update to ${MIN_SAFE_NEXT} or later for critical fixes.` });

  const rules = await timed(() => getSecurityRules().getFirestoreRuleset(), 6000);
  if (rules.error) {
    checks.push({ id: 'rules', label: 'Tightened Firestore rules are live', status: 'unknown', detail: `Couldn't read the deployed rules: ${rules.error}` });
  } else {
    const src = rules.value?.source?.map(s => s.content).join('\n') ?? '';
    const created = rules.value?.createTime ? new Date(rules.value.createTime).toLocaleDateString('en-CA') : 'unknown date';
    // Compare with firestore.rules as it is in this deploy (traced in next.config.ts).
    const local = await readFile(path.join(process.cwd(), 'firestore.rules'), 'utf8').catch(() => null);
    const norm = (t: string) => t.replace(/\r/g, '').trim();
    if (local === null) {
      checks.push({ id: 'rules', label: 'Firestore rules match the code', status: 'unknown', detail: `Couldn't read firestore.rules in this deploy. The live rules are from ${created}.` });
    } else {
      checks.push(norm(src) === norm(local)
        ? { id: 'rules', label: 'Firestore rules match the code', status: 'ok', detail: `The live rules, deployed ${created}, match firestore.rules.` }
        : { id: 'rules', label: 'Firestore rules match the code', status: 'fail', detail: `The live rules (deployed ${created}) differ from firestore.rules in this deploy. Ship this code, run /admin/migrate, then deploy the rules.` });
    }
  }

  const upstash = !!(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);
  checks.push({ id: 'ratelimit', label: 'Rate limiting is on', status: upstash ? 'ok' : 'fail',
    detail: upstash ? 'Upstash is set up.' : 'The Upstash variables are missing, so every rate limit is off.' });

  const priceIds = ['STRIPE_PRO_MONTHLY_PRICE_ID_USD', 'STRIPE_PRO_MONTHLY_PRICE_ID_CAD', 'STRIPE_PRO_YEARLY_PRICE_ID_USD', 'STRIPE_PRO_YEARLY_PRICE_ID_CAD'];
  const missingStripe = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', ...priceIds].filter(k => !env[k]);
  checks.push({ id: 'stripe', label: 'Stripe is fully set up', status: missingStripe.length ? 'fail' : 'ok',
    detail: missingStripe.length ? `Missing: ${missingStripe.join(', ')}.` : 'Secret key, webhook secret and all four prices are set.' });

  const secret = env.ADMIN_MIGRATION_SECRET ?? '';
  checks.push(!secret
    ? { id: 'secret', label: 'Admin secret is strong', status: 'ok', detail: 'Not set, so the secret-only admin routes are off.' }
    : secret.length >= 32
      ? { id: 'secret', label: 'Admin secret is strong', status: 'ok', detail: `${secret.length} characters.` }
      : { id: 'secret', label: 'Admin secret is strong', status: 'warn', detail: `Only ${secret.length} characters, and those routes have no rate limit. Use 32 or more.` });

  checks.push({ id: 'appurl', label: 'App URL is set', status: env.NEXT_PUBLIC_APP_URL ? 'ok' : 'warn',
    detail: env.NEXT_PUBLIC_APP_URL ? `Email links point at ${env.NEXT_PUBLIC_APP_URL}.` : 'NEXT_PUBLIC_APP_URL is missing, so links in emails may be wrong.' });

  // Pro without a Stripe subscription means a manual grant, or someone got around the rules.
  const proSnap = await db.collection('users').where('tier', '==', 'Pro').select('stripeSubscriptionId', 'role').get();
  const unpaidPro = proSnap.docs.filter(d => !d.get('stripeSubscriptionId') && d.get('role') !== 'admin');
  checks.push({ id: 'unpaid-pro', label: 'Every Pro account is paying', status: unpaidPro.length ? 'warn' : 'ok',
    items: unpaidPro.map(d => d.id),
    detail: unpaidPro.length
      ? `${unpaidPro.length} Pro account${unpaidPro.length === 1 ? ' has' : 's have'} no Stripe subscription: ${unpaidPro.slice(0, 5).map(d => d.id).join(', ')}${unpaidPro.length > 5 ? '…' : ''}`
      : 'Every Pro account (besides admins) has a subscription.' });

  if (m) {
    checks.push({ id: 'admins', label: 'Admin accounts', status: m.admins > 1 ? 'warn' : 'ok',
      items: [`${m.admins} admins`],
      detail: m.admins > 1 ? `${m.admins} accounts are admins. Expected just you.` : `${m.admins} admin account.` });
    checks.push({ id: 'unverified', label: 'Unverified email accounts', status: m.unverifiedOld > 0 ? 'warn' : 'ok',
      detail: m.unverifiedOld
        ? `${m.unverifiedOld} email sign-up${m.unverifiedOld === 1 ? '' : 's'} older than a week never verified. They can still be found in search by that email.`
        : 'No old unverified accounts.' });
  }

  // If this can't be read, show everything.
  const hidden = await db.doc(HIDDEN_CHECKS_DOC).get()
    .then(d => (d.data() ?? {}) as HiddenChecks)
    .catch(async (err): Promise<HiddenChecks> => { await reportError('api/admin/dashboard', err, { context: { part: 'hidden checks' } }); return {}; });
  return checks.map(ch => ({ ...ch, hidden: isHidden(ch, hidden) }));
}

export async function GET(request: Request) {
  const gate = await requireAdmin(request);
  if (gate instanceof NextResponse) return gate;

  const now = Date.now();
  // Each part fails on its own, so one broken query doesn't blank the page.
  const settle = async <T,>(name: string, p: Promise<T>) => {
    try { return { data: await p, error: null }; }
    catch (err) {
      await reportError('api/admin/dashboard', err, { context: { part: name } });
      return { data: null, error: err instanceof Error ? err.message.slice(0, 300) : 'Failed' };
    }
  };

  const [m, c, a, e, s, ai] = await Promise.all([
    settle('members', members(now)),
    settle('content', content(now)),
    settle('activity', activity(now)),
    settle('errors', errors(now)),
    settle('services', services()),
    settle('ai', aiSpend(now)),
  ]);
  const security = await settle('security', securityChecks(m.data));

  return NextResponse.json({
    generatedAt: now,
    deploy: {
      env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'unknown',
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      commitMessage: process.env.VERCEL_GIT_COMMIT_MESSAGE?.split('\n')[0]?.slice(0, 120) ?? null,
      region: process.env.VERCEL_REGION ?? null,
      nextVersion,
    },
    members: m,
    content: c,
    activity: a,
    errors: e,
    services: s,
    ai,
    security,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
