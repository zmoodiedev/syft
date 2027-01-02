// Server only: reads shares with the Admin SDK, which skips the Firestore rules.
import { db } from '@/lib/firebase-admin';
import { areFriends, canViewRecipe, publicIdentity } from '@/lib/relations';
import { isSuspended } from '@/lib/suspensions';

/** The recipe fields a share may show. Never owner-only fields like sharedWith or locked. */
const PUBLIC_FIELDS = [
  'name', 'servings', 'prepTime', 'cookTime', 'ingredients', 'instructions',
  'categories', 'imageUrl', 'sourceUrl', 'sourceName', 'userId',
] as const;

export interface SharedRecipeView {
  shareId: string;
  kind: 'link' | 'friend';
  senderName: string | null;
  recipe: Record<string, unknown> & { id: string; name: string };
}

/**
 * Loads a share and its recipe.
 * - Link shares (made with "Copy link") are open to anyone who has the link.
 * - Friend shares are only for the sender and the recipient, while they're still friends:
 *   pass their uid as viewerId.
 * Returns null when the share doesn't exist, the viewer may not see it, or the recipe is gone.
 */
export async function loadShare(shareId: string, viewerId?: string | null): Promise<SharedRecipeView | null> {
  if (!shareId || shareId.includes('/')) return null;
  const shareSnap = await db.collection('sharedRecipes').doc(shareId).get();
  if (!shareSnap.exists) return null;
  const share = shareSnap.data()!;

  const kind = share.kind === 'link' ? 'link' : 'friend';
  if (kind === 'friend' && (!viewerId || (viewerId !== share.senderId && viewerId !== share.receiverId))) return null;

  const recipeSnap = await db.collection('recipes').doc(String(share.recipeId)).get();
  if (!recipeSnap.exists) return null;
  const data = recipeSnap.data()!;

  // A share is only as good as the sender's own access. Share records can be written from the
  // browser, so never trust one on its own: link shares must come from the recipe's owner,
  // and friend shares from someone who could see the recipe themselves.
  const senderId = String(share.senderId ?? '');
  if (kind === 'friend' && viewerId !== senderId && !(await areFriends(senderId, viewerId!))) return null;
  if (kind === 'link' ? data.userId !== senderId : !(await canViewRecipe(senderId, data))) return null;

  if (await isSuspended(String(data.userId))) return null;

  const recipe: Record<string, unknown> & { id: string; name: string } = { id: recipeSnap.id, name: String(data.name ?? 'Untitled recipe') };
  for (const key of PUBLIC_FIELDS) if (data[key] !== undefined) recipe[key] = data[key];

  return { shareId, kind, senderName: (await publicIdentity(senderId)).name, recipe };
}

type DocRef = FirebaseFirestore.DocumentReference;

async function deleteRefs(refs: DocRef[]): Promise<number> {
  const unique = [...new Map(refs.map(r => [r.path, r])).values()];
  for (let i = 0; i < unique.length; i += 400) {
    const batch = db.batch();
    unique.slice(i, i + 400).forEach(r => batch.delete(r));
    await batch.commit();
  }
  return unique.length;
}

/** Removes a person's own links to a recipe, so the address stops working. */
export async function deleteLinks(userId: string, recipeId: string): Promise<number> {
  const snap = await db.collection('sharedRecipes')
    .where('senderId', '==', userId).where('recipeId', '==', recipeId).where('kind', '==', 'link').get();
  return deleteRefs(snap.docs.map(d => d.ref));
}

/** Removes every share of these recipes (links and friend shares, by anyone). */
export async function deleteSharesForRecipes(recipeIds: string[]): Promise<number> {
  const refs: DocRef[] = [];
  for (let i = 0; i < recipeIds.length; i += 30) {
    const snap = await db.collection('sharedRecipes').where('recipeId', 'in', recipeIds.slice(i, i + 30)).get();
    refs.push(...snap.docs.map(d => d.ref));
  }
  return deleteRefs(refs);
}

/** Removes every share a user sent or received. */
export async function deleteSharesForUser(userId: string): Promise<number> {
  const [sent, received] = await Promise.all([
    db.collection('sharedRecipes').where('senderId', '==', userId).get(),
    db.collection('sharedRecipes').where('receiverId', '==', userId).get(),
  ]);
  return deleteRefs([...sent.docs, ...received.docs].map(d => d.ref));
}
