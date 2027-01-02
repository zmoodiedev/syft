import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';
import { IMPORTS_PER_DAY, PHOTOS_PER_DAY, SCANS_PER_DAY } from '@/app/lib/limits';
import { reportError } from '@/lib/error-log';

// Only initialise the client when env vars are present so the app
// runs locally without a Redis instance (rate-limiting is skipped).
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url:   process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
        // One quick retry. The default five would keep people waiting while Upstash is down.
        retry: { retries: 1, backoff: () => 200 },
      })
    : null;

// Each limiter gets its own prefix, or they'd all share one counter per identifier.
function makeRatelimit(name: string, requests: number, window: `${number} ${'s' | 'm' | 'h' | 'd'}`) {
  if (!redis) return null;
  return new Ratelimit({ redis, prefix: `syft:rl:${name}`, limiter: Ratelimit.slidingWindow(requests, window), timeout: 3000 });
}

// Per-user limits for expensive AI / storage endpoints
export const scraperLimit   = makeRatelimit('scrape', 10, '1 m');  // 10 scrapes / min / user
export const visionLimit    = makeRatelimit('vision', 5,  '1 m');  // 5 vision scans / min / user
// Daily caps on the AI tools, so one account (or a script) can't run up a big bill
export { IMPORTS_PER_DAY, SCANS_PER_DAY };
export const scraperDailyLimit = makeRatelimit('scrape-day', IMPORTS_PER_DAY, '1 d');
export const visionDailyLimit  = makeRatelimit('vision-day', SCANS_PER_DAY, '1 d');
export const uploadLimit    = makeRatelimit('upload', 20, '1 m');  // 20 uploads / min / user
export const photoDailyLimit = makeRatelimit('photo-day', PHOTOS_PER_DAY, '1 d'); // photos checked / day / user
// Finding a friend reads every profile, and Firestore bills per read
export const searchLimit      = makeRatelimit('user-search', 15, '1 m');      // 15 searches / min / user
export const searchDailyLimit = makeRatelimit('user-search-day', 200, '1 d'); // 200 searches / day / user

// Anti-spam limits for things that reach other people or our inbox
export const notifyLimit    = makeRatelimit('notify', 30, '1 m');  // notifications + pushes / min / user
export const shareLimit     = makeRatelimit('share',  20, '1 m');  // share links / min / user
export const contactLimit   = makeRatelimit('contact', 3, '10 m'); // contact messages / 10 min / IP
export const reportLimit    = makeRatelimit('report', 20, '1 d');     // reports / day / user
export const reportIpLimit  = makeRatelimit('report-ip', 5, '1 h');   // reports without an account / hour / IP
export const signupLimit    = makeRatelimit('signup', 2, '1 d');   // signup emails / day / user
export const resetIpLimit   = makeRatelimit('reset-ip', 5, '10 m');   // password reset emails / 10 min / IP
export const resetToLimit   = makeRatelimit('reset-to', 3, '1 h');    // password reset emails / hour / address
export const verifyLimit    = makeRatelimit('verify', 3, '1 h');      // verification emails / hour / user
export const errorReportLimit = makeRatelimit('error-report', 10, '10 m'); // browser error reports / 10 min / IP

/** The caller's IP, as Vercel reports it. */
export function clientIp(request: Request): string {
  return request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown';
}

// During an outage every request fails the same way, so log it at most every 5 minutes per server.
const OUTAGE_LOG_GAP = 5 * 60_000;
let lastOutageLog = 0;

async function reportOutage(err: unknown) {
  if (Date.now() - lastOutageLog < OUTAGE_LOG_GAP) return;
  lastOutageLog = Date.now();
  await reportError('rate-limit', err);
}

/**
 * Touches the database so Upstash doesn't shut it down for being unused (see /api/cron/keep-alive).
 * Returns false when Upstash isn't set up.
 */
export async function keepAlive(): Promise<boolean> {
  if (!redis) return false;
  await redis.set('syft:keep-alive', new Date().toISOString());
  return true;
}

/**
 * Check rate limit for a given userId.
 * Returns a 429 NextResponse if the limit is exceeded, or null if OK.
 * If Redis is not configured, always returns null (fail-open).
 *
 * If Upstash can't be reached the request goes through too, so an outage doesn't take down
 * password resets or the contact form. Anything that costs money per call should pass
 * `blockedMessage`: it's refused with a 503 and that message instead.
 */
export async function checkRateLimit(
  limiter: Ratelimit | null,
  identifier: string,
  message = 'Too many requests. Please wait a moment and try again.',
  blockedMessage?: string,
): Promise<NextResponse | null> {
  if (!limiter) return null;

  let result: Awaited<ReturnType<Ratelimit['limit']>>;
  try {
    result = await limiter.limit(identifier);
    // On a timeout the library reports success without having counted anything.
    if (result.reason === 'timeout') throw new Error('Upstash timed out');
  } catch (err) {
    await reportOutage(err);
    return blockedMessage ? NextResponse.json({ error: blockedMessage }, { status: 503 }) : null;
  }

  const { success, limit, remaining, reset } = result;
  if (success) return null;

  return NextResponse.json(
    { error: message },
    {
      status: 429,
      headers: {
        'X-RateLimit-Limit':     String(limit),
        'X-RateLimit-Remaining': String(remaining),
        'X-RateLimit-Reset':     String(reset),
        'Retry-After':           String(Math.ceil((reset - Date.now()) / 1000)),
      },
    }
  );
}
