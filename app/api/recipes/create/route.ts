import { NextResponse } from 'next/server';
import { reportError } from '@/lib/error-log';
import { db, auth } from '@/lib/firebase-admin';
import { TIER_FEATURES } from '@/app/lib/tiers';
import { FieldValue } from 'firebase-admin/firestore';
import { logEvent } from '@/lib/analytics-server';
import { PhotoError, savePhotoFromWeb } from '@/lib/save-photo';

export async function POST(request: Request) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let userId: string;
  try {
    const decoded = await auth.verifyIdToken(token, true); // true: refuse suspended accounts too
    userId = decoded.uid;
  } catch {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
  }

  try {
    const userDoc = await db.collection('users').doc(userId).get();
    const tier = (userDoc.data()?.tier as keyof typeof TIER_FEATURES) ?? 'Free';
    const limit = TIER_FEATURES[tier]?.maxRecipes ?? 15;

    // Count existing recipes (server-side, no client bypass possible)
    const countSnap = await db.collection('recipes')
      .where('userId', '==', userId)
      .select()
      .get();
    const count = countSnap.size;

    if (count >= limit) {
      await logEvent(userId, 'recipe_limit_reached', { count, limit, tier });
      return NextResponse.json(
        { error: 'limit_reached', limit, count },
        { status: 403 }
      );
    }

    // Strip any client-supplied userId and write with the verified one
    const body = await request.json();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { userId: _ignored, id: _id, ...recipeFields } = body;

    // Every recipe needs a visibility: the Firestore rules decide who can read it from this.
    // Anything missing or unknown becomes friends-only. sharedWith and locked never carry over.
    const vis = String(recipeFields.visibility ?? '').toLowerCase();
    delete recipeFields.sharedWith;
    delete recipeFields.locked;

    // Recipes only ever show photos Syft has checked and stored. One from another website is copied
    // here. If that doesn't work out, the recipe still saves, without it.
    const { imageUrl } = recipeFields;
    let photoNote: string | undefined;
    if (imageUrl !== undefined) recipeFields.imageUrl = null;
    if (typeof imageUrl === 'string' && imageUrl) {
      try {
        recipeFields.imageUrl = await savePhotoFromWeb(imageUrl, userId);
      } catch (err) {
        if (!(err instanceof PhotoError)) throw err;
        photoNote = err.message;
      }
    }

    const docRef = await db.collection('recipes').add({
      ...recipeFields,
      visibility: vis === 'private' ? 'private' : 'friends',
      userId,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ id: docRef.id, count: count + 1, limit, ...(photoNote && { photoNote }) });
  } catch (error) {
    await reportError('api/recipes/create', error);
    return NextResponse.json({ error: 'Failed to create recipe' }, { status: 500 });
  }
}
