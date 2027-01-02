import { NextResponse } from 'next/server';
import { block, blockedBy, unblock } from '@/lib/blocks';
import { db } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';
import { checkRateLimit, notifyLimit } from '@/lib/rate-limit';
import { publicIdentity } from '@/lib/relations';
import { signedInUser } from '@/lib/signed-in';

export const runtime = 'nodejs';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The people you've blocked. */
export async function GET(request: Request) {
  const uid = await signedInUser(request);
  if (typeof uid !== 'string') return uid;
  try {
    const people = await Promise.all((await blockedBy(uid)).map(async id => ({ id, name: (await publicIdentity(id)).name })));
    return NextResponse.json({ people }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    await reportError('api/blocks', error);
    return refuse('Failed to load', 500);
  }
}

// Open to every plan, and to people who haven't confirmed their email: anyone can protect themselves.
async function change(request: Request, apply: (uid: string, other: string) => Promise<void>, mustExist: boolean) {
  const uid = await signedInUser(request);
  if (typeof uid !== 'string') return uid;
  const limited = await checkRateLimit(notifyLimit, uid);
  if (limited) return limited;
  try {
    const { userId } = await request.json().catch(() => ({}));
    if (typeof userId !== 'string' || !userId || userId.includes('/') || userId === uid) return refuse('Who is it?', 400);
    if (mustExist && !(await db.collection('users').doc(userId).get()).exists) return refuse('User not found', 404);
    await apply(uid, userId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    await reportError('api/blocks', error);
    return refuse('That didn’t work. Try again.', 500);
  }
}

export const POST = (request: Request) => change(request, block, true);
export const DELETE = (request: Request) => change(request, unblock, false);
