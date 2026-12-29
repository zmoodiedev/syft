import { NextResponse } from 'next/server';
import { reportError } from '@/lib/error-log';
import { keepAlive } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Runs once a day (vercel.json) so Upstash doesn't shut down our free database for being unused.
 * Vercel only runs it on production. If CRON_SECRET is set, Vercel sends it and we check it.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('Authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    return NextResponse.json({ ok: await keepAlive() });
  } catch (error) {
    await reportError('api/cron/keep-alive', error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
