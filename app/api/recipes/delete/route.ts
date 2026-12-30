import { NextResponse } from 'next/server';
import { db, auth } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';
import { deletePhotos } from '@/lib/photos';
import { deleteSharesForRecipes } from '@/lib/sharedRecipe';

export const runtime = 'nodejs';

export async function DELETE(request: Request) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let userId: string;
  try {
    const decoded = await auth.verifyIdToken(token);
    userId = decoded.uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { recipeId } = await request.json();
    if (!recipeId) {
      return NextResponse.json({ error: 'Recipe ID is required' }, { status: 400 });
    }

    const recipeRef = db.collection('recipes').doc(recipeId);
    const recipeSnap = await recipeRef.get();

    if (!recipeSnap.exists) {
      return NextResponse.json({ error: 'Recipe not found' }, { status: 404 });
    }

    const recipeData = recipeSnap.data()!;

    if (recipeData.userId !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Links and friend shares of this recipe would only show "doesn't work" now.
    try {
      await deleteSharesForRecipes([recipeId]);
    } catch (err) {
      await reportError('api/recipes/delete', err, { userId, context: { step: 'shares' } });
    }

    await recipeRef.delete();

    // Last, so the recipe itself doesn't count as still using its photo.
    try {
      await deletePhotos([recipeData.imageUrl], userId);
    } catch (err) {
      await reportError('api/recipes/delete', err, { userId, context: { step: 'photo' } });
    }

    return NextResponse.json({ message: 'Recipe deleted successfully' });
  } catch (error) {
    await reportError('api/recipes/delete', error, { userId });
    return NextResponse.json({ error: 'Failed to delete recipe' }, { status: 500 });
  }
}
