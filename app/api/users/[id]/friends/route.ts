import { NextRequest, NextResponse } from 'next/server';
import { blockedEitherWay } from '@/lib/blocks';
import { db } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';
import { areFriends } from '@/lib/relations';
import { signedInUser } from '@/lib/signed-in';

/**
 * Someone's friends, for them and their friends only. Friends with a private profile are left
 * out, unless the viewer is friends with them too. So is anyone the viewer blocked, or who blocked them.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await signedInUser(req);
  if (typeof viewer !== 'string') return viewer;
  const { id } = await params;

  try {
    if (viewer !== id && !(await areFriends(viewer, id))) return NextResponse.json({ friends: [] });

    const blocked = await blockedEitherWay(viewer);
    const snap = await db.collection('friendships').where('userIds', 'array-contains', id).get();
    const friends = await Promise.all(
      snap.docs.map(async (d) => {
        const friendId = (d.data().userIds as string[]).find((uid) => uid !== id);
        if (!friendId || blocked.has(friendId)) return null;
        const data = (await db.collection('users').doc(friendId).get()).data();
        if (!data) return null;
        if (data.profileVisibility === 'private' && viewer !== id && viewer !== friendId && !(await areFriends(viewer, friendId))) return null;
        return { id: friendId, displayName: data.displayName ?? null, photoURL: data.photoURL ?? null };
      })
    );

    return NextResponse.json({ friends: friends.filter(Boolean) }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    await reportError('api/users/[id]/friends', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
