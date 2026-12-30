import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { auth, db } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

// Our server sends notifications to this address, so it has to belong to a browser's push service.
const PUSH_HOSTS = /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
function isPushService(endpoint: unknown): boolean {
  try {
    const url = new URL(String(endpoint));
    return url.protocol === 'https:' && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let uid: string;
  try {
    const decoded = await auth.verifyIdToken(token);
    uid = decoded.uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { subscription } = await req.json();
  if (!isPushService(subscription?.endpoint)) return NextResponse.json({ error: 'Invalid subscription' }, { status: 400 });

  await db.collection('users').doc(uid).update({
    pushSubscription: JSON.stringify(subscription),
    pushNotificationsEnabled: true,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const token = req.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let uid: string;
  try {
    const decoded = await auth.verifyIdToken(token);
    uid = decoded.uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await db.collection('users').doc(uid).update({
    pushSubscription: FieldValue.delete(),
    pushNotificationsEnabled: false,
  });

  return NextResponse.json({ ok: true });
}
