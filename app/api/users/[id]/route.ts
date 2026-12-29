import { NextRequest, NextResponse } from 'next/server';
import { auth, db } from '@/lib/firebase-admin';
import { areFriends } from '@/lib/relations';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const userDoc = await db.collection('users').doc(id).get();
    if (!userDoc.exists) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const data = userDoc.data()!;
    const profileVisibility = data.profileVisibility === 'private' ? 'private' : 'public';

    // Private profiles: only the person and their friends see the photo, bio and dates.
    if (profileVisibility === 'private') {
      let viewer: string | null = null;
      const token = req.headers.get('Authorization')?.split('Bearer ')[1];
      if (token) {
        try { viewer = (await auth.verifyIdToken(token)).uid; } catch { viewer = null; }
      }
      if (!viewer || (viewer !== id && !(await areFriends(viewer, id)))) {
        return NextResponse.json({
          id: userDoc.id,
          displayName: data.displayName ?? null,
          photoURL: null,
          bio: null,
          tier: data.tier ?? 'Free',
          profileVisibility,
          friendsVisibility: data.friendsVisibility ?? 'public',
          createdAt: null,
          updatedAt: null,
        }, { headers: { 'Cache-Control': 'private, no-store' } });
      }
    }

    return NextResponse.json({
      id: userDoc.id,
      displayName: data.displayName ?? null,
      photoURL: data.photoURL ?? null,
      bio: data.bio ?? null,
      tier: data.tier ?? 'Free',
      profileVisibility: data.profileVisibility ?? 'public',
      friendsVisibility: data.friendsVisibility ?? 'public',
      createdAt: data.createdAt?.toDate?.()?.toISOString() ?? null,
      updatedAt: data.updatedAt?.toDate?.()?.toISOString() ?? null,
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
