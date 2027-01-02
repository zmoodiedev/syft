import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { hasBlocked } from '@/lib/blocks';
import { db } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';
import { checkRateLimit, notifyLimit } from '@/lib/rate-limit';
import { areFriends, pendingRequest } from '@/lib/relations';
import { confirmedUser } from '@/lib/signed-in';

export const runtime = 'nodejs';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Sends a friend request. Server-only, so the names and photos come from the two profiles
 * (nobody can ask under a made-up name) and the sender can't skip the Pro check.
 */
export async function POST(request: Request) {
  const uid = await confirmedUser(request);
  if (typeof uid !== 'string') return uid;

  const limited = await checkRateLimit(notifyLimit, uid);
  if (limited) return limited;

  try {
    const { receiverId } = await request.json().catch(() => ({}));
    if (typeof receiverId !== 'string' || !receiverId || receiverId.includes('/')) return refuse('Who is it for?', 400);
    if (receiverId === uid) return refuse('You cannot send a friend request to yourself', 400);

    const [me, them] = (await Promise.all([uid, receiverId].map(id => db.collection('users').doc(id).get()))).map(d => d.data());
    // Someone who's been blocked gets the same answer as for an account that doesn't exist.
    if (!them || await hasBlocked(receiverId, uid)) return refuse('User not found', 404);
    if (await hasBlocked(uid, receiverId)) return refuse('You blocked them. Unblock them first.', 409);
    if ((me?.tier ?? 'Free') === 'Free') return refuse('Friends is a Pro feature', 403);

    if (await pendingRequest(uid, receiverId)) return refuse('Friend request already sent', 409);
    if (await pendingRequest(receiverId, uid)) return refuse('This user has already sent you a friend request', 409);
    if (await areFriends(uid, receiverId)) return refuse('Already friends with this user', 409);

    // Someone on Free can't have friends yet: hold it until they get Pro (see the Stripe webhook).
    const held = (them.tier ?? 'Free') === 'Free';
    const ref = await db.collection('friendRequests').add({
      senderId: uid,
      receiverId,
      senderName: me?.displayName || 'Unknown User',
      senderPhotoURL: me?.photoURL ?? null,
      receiverName: them.displayName || 'Unknown User',
      receiverPhotoURL: them.photoURL ?? null,
      status: 'pending',
      ...(held ? { blockedByTier: true } : {}),
      createdAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ id: ref.id, held });
  } catch (error) {
    await reportError('api/friends/request', error);
    return refuse('Failed to send the request', 500);
  }
}
