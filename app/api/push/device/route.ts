import { NextResponse } from 'next/server';
import { auth } from '@/lib/firebase-admin';
import { removeDevice, saveDevice } from '@/lib/app-push';
import { reportError } from '@/lib/error-log';

export const runtime = 'nodejs';

/** Turns notifications on (POST) or off (DELETE) for one phone with the Android app. */
async function handle(request: Request, action: (uid: string, token: string) => Promise<void>) {
  const idToken = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!idToken) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(idToken)).uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const token = body?.token;
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 400 });
  }

  try {
    await action(uid, token);
    return NextResponse.json({ ok: true });
  } catch (error) {
    await reportError('api/push/device', error);
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 });
  }
}

export const POST = (request: Request) => handle(request, saveDevice);
export const DELETE = (request: Request) => handle(request, removeDevice);
