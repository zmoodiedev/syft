import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { auth, db } from '@/lib/firebase-admin';
import { areFriends, friendShare, pendingRequest, publicIdentity } from '@/lib/relations';
import { checkRateLimit, notifyLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

/**
 * Creates a notification for someone else. Each type needs a real relationship behind it
 * (a pending request, a friendship, an actual share), and names, photos and recipe names
 * come from the database rather than the request, so nobody can notify strangers or put
 * words in someone else's mouth.
 */
export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let caller: string;
  try {
    caller = (await auth.verifyIdToken(token)).uid;
  } catch {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
  }

  const limited = await checkRateLimit(notifyLimit, caller);
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  const userId = typeof body.userId === 'string' ? body.userId : '';
  const type = typeof body.type === 'string' ? body.type : '';
  const relatedItemId = typeof body.relatedItemId === 'string' ? body.relatedItemId : undefined;
  if (!userId || !type) return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });

  // Who the notification is "from", and any extra fields, decided per type.
  let from = caller;
  const extra: Record<string, unknown> = {};

  switch (type) {
    case 'friend_request':
    case 'friend_request_gated': {
      const request = await pendingRequest(caller, userId, relatedItemId);
      if (!request) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      extra.relatedItemId = request.id;
      break;
    }
    case 'friend_request_pending': {
      // A note to yourself that your request to someone is waiting on them.
      const other = typeof body.fromUserId === 'string' ? body.fromUserId : '';
      if (userId !== caller || !(await pendingRequest(caller, other))) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      from = other;
      break;
    }
    case 'friend_accept':
    case 'follow': {
      if (!(await areFriends(caller, userId))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      break;
    }
    case 'recipe_share': {
      const share = await friendShare(caller, userId, relatedItemId);
      if (!share) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      const s = share as Record<string, unknown>;
      extra.relatedItemId = share.id;
      extra.relatedItemName = (s.recipeName as string | undefined) ?? null;
      extra.recipeId = (s.recipeId as string | undefined) ?? null;
      break;
    }
    default:
      return NextResponse.json({ error: 'Unknown type' }, { status: 400 });
  }

  try {
    const who = await publicIdentity(from);
    const ref = await db.collection('notifications').add({
      userId,
      type,
      fromUserId: from,
      fromUserName: who.name,
      fromUserPhoto: who.photo,
      isRead: false,
      createdAt: FieldValue.serverTimestamp(),
      ...extra,
    });
    return NextResponse.json({ id: ref.id });
  } catch (error) {
    console.error('Error creating notification:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
