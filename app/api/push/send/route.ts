import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { auth, db } from '@/lib/firebase-admin';
import webpush from 'web-push';
import { friendShare, pendingRequest, publicIdentity } from '@/lib/relations';
import { checkRateLimit, notifyLimit } from '@/lib/rate-limit';
import { FieldValue } from 'firebase-admin/firestore';

// Configure lazily: calling setVapidDetails at module load crashes `next build`
// in any environment where the VAPID keys aren't set (e.g. Vercel Preview).
let vapidConfigured = false;
function configureVapid(): boolean {
  if (vapidConfigured) return true;
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!subject || !publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let caller: string;
  try {
    caller = (await auth.verifyIdToken(token)).uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limited = await checkRateLimit(notifyLimit, caller);
  if (limited) return limited;

  const { toUserId, type, shareId } = await req.json();
  if (!toUserId || !type) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  // Only push to people you actually have something pending with. Names come from the
  // database, not the request, so the text can't be made up.
  let recipeName: string | null = null;
  if (type === 'friend_request') {
    if (!(await pendingRequest(caller, toUserId))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } else if (type === 'recipe_share') {
    const share = await friendShare(caller, toUserId, typeof shareId === 'string' ? shareId : undefined);
    if (!share) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    recipeName = ((share as Record<string, unknown>).recipeName as string | undefined) ?? null;
  } else {
    return NextResponse.json({ error: 'Unknown type' }, { status: 400 });
  }
  const senderName = (await publicIdentity(caller)).name;

  const userDoc = await db.collection('users').doc(toUserId).get();
  if (!userDoc.exists) return NextResponse.json({ ok: true });

  const userData = userDoc.data()!;
  if (!userData.pushNotificationsEnabled || !userData.pushSubscription) {
    return NextResponse.json({ ok: true });
  }

  let subscription: webpush.PushSubscription;
  try {
    subscription = JSON.parse(userData.pushSubscription);
  } catch {
    return NextResponse.json({ ok: true });
  }

  const messages: Record<string, { title: string; body: string; url: string }> = {
    friend_request: {
      title: 'New friend request',
      body: `${senderName || 'Someone'} wants to be your friend on Syft.`,
      url: `/profile/${toUserId}?tab=friends`,
    },
    recipe_share: {
      title: 'Recipe shared with you',
      body: `${senderName || 'A friend'} shared "${recipeName || 'a recipe'}" with you.`,
      url: '/recipes',
    },
  };

  const payload = messages[type];
  if (!payload) return NextResponse.json({ error: 'Unknown type' }, { status: 400 });

  if (!configureVapid()) {
    console.warn('Push not sent: VAPID keys are not configured in this environment.');
    return NextResponse.json({ ok: true });
  }

  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
  } catch (err: unknown) {
    // Expired or invalid subscription — clean up so we don't keep trying
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 410 || statusCode === 404) {
      await db.collection('users').doc(toUserId).update({
        pushSubscription: FieldValue.delete(),
        pushNotificationsEnabled: false,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
