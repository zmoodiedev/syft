import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { db, auth } from '@/lib/firebase-admin';
import { checkRateLimit, shareLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

/**
 * Creates (or returns the existing) public link for one of your own recipes.
 * Only the owner can make a link, so nobody can publish a friend's recipe.
 */
export async function POST(request: Request) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(token)).uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limited = await checkRateLimit(shareLimit, uid);
  if (limited) return limited;

  try {
    const { recipeId } = await request.json();
    if (typeof recipeId !== 'string' || !recipeId || recipeId.includes('/')) {
      return NextResponse.json({ error: 'Recipe is required' }, { status: 400 });
    }

    const recipeSnap = await db.collection('recipes').doc(recipeId).get();
    if (!recipeSnap.exists) return NextResponse.json({ error: 'Recipe not found' }, { status: 404 });
    const recipe = recipeSnap.data()!;
    if (recipe.userId !== uid) return NextResponse.json({ error: 'Only the owner can share a link' }, { status: 403 });

    // Sharing is a Pro feature.
    const userSnap = await db.collection('users').doc(uid).get();
    const tier = userSnap.data()?.tier;
    if (tier !== 'Pro' && tier !== 'Beta Tester') {
      return NextResponse.json({ error: 'Sharing is a Pro feature' }, { status: 403 });
    }

    // One link per recipe: reuse it if it exists.
    const existing = await db.collection('sharedRecipes')
      .where('senderId', '==', uid)
      .where('recipeId', '==', recipeId)
      .where('kind', '==', 'link')
      .limit(1)
      .get();
    if (!existing.empty) return NextResponse.json({ id: existing.docs[0].id });

    const ref = await db.collection('sharedRecipes').add({
      kind: 'link',
      recipeId,
      recipeName: recipe.name ?? '',
      recipeImageUrl: recipe.imageUrl ?? null,
      senderId: uid,
      senderName: userSnap.data()?.displayName ?? null,
      receiverId: null,
      status: 'link',
      createdAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ id: ref.id });
  } catch (error) {
    console.error('Error creating share link:', error);
    return NextResponse.json({ error: 'Failed to create link' }, { status: 500 });
  }
}
