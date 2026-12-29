import { NextResponse } from 'next/server';
import { auth } from '@/lib/firebase-admin';
import { logError } from '@/lib/error-log';
import { errorReportLimit, checkRateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

// Errors the browser hits (app/error.tsx). Anyone can post here, so it's rate limited by IP,
// size capped, and only takes plain strings. Without Upstash, or while it's down,
// there's no limit, so it's off.
export async function POST(request: Request) {
  if (!errorReportLimit) return NextResponse.json({ ok: true });
  const limited = await checkRateLimit(errorReportLimit, clientIp(request), undefined, 'Unavailable');
  if (limited) return NextResponse.json({ ok: true });

  const raw = await request.text();
  if (raw.length > 8000) return NextResponse.json({ ok: true });

  try {
    const body = JSON.parse(raw) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
    const message = str(body.message);
    if (!message) return NextResponse.json({ ok: true });

    // Attach the user only when the token checks out.
    let userId: string | undefined;
    const token = request.headers.get('Authorization')?.split('Bearer ')[1];
    if (token) {
      try { userId = (await auth.verifyIdToken(token)).uid; } catch { /* signed out or expired */ }
    }

    await logError({
      source: 'client',
      message,
      stack: str(body.stack),
      digest: str(body.digest),
      path: str(body.path),
      userId,
      context: { userAgent: (request.headers.get('user-agent') ?? '').slice(0, 200) },
    });
  } catch {
    // Bad JSON: ignore.
  }
  return NextResponse.json({ ok: true });
}
