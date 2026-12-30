import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';
import { areFriends } from '@/lib/relations';
import { signedInUser } from '@/lib/signed-in';

/** Another person's profile, for signed-in people. Never email, billing or privacy settings. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await signedInUser(req);
  if (typeof viewer !== 'string') return viewer;
  const { id } = await params;

  try {
    const userDoc = await db.collection('users').doc(id).get();
    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    const data = userDoc.data()!;

    // Strangers get what search shows. With a private profile, only the name.
    const close = viewer === id || await areFriends(viewer, id);
    const isPrivate = data.profileVisibility === 'private';

    return NextResponse.json({
      id: userDoc.id,
      displayName: data.displayName ?? null,
      photoURL: close || !isPrivate ? data.photoURL ?? null : null,
      bio: close || !isPrivate ? data.bio ?? null : null,
      ...(close && {
        tier: data.tier ?? 'Free',
        createdAt: data.createdAt?.toDate?.()?.toISOString() ?? null,
        updatedAt: data.updatedAt?.toDate?.()?.toISOString() ?? null,
      }),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    await reportError('api/users/[id]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
