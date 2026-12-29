// Server only: relationship checks used to decide who may notify, push or share to whom.
import { db } from '@/lib/firebase-admin';

/** Friendship docs are `${a}_${b}` in either order. */
export async function areFriends(a: string, b: string): Promise<boolean> {
  if (!a || !b || a === b) return false;
  const [x, y] = await Promise.all([
    db.collection('friendships').doc(`${a}_${b}`).get(),
    db.collection('friendships').doc(`${b}_${a}`).get(),
  ]);
  return x.exists || y.exists;
}

/** The pending friend request from `from` to `to`, if there is one. */
export async function pendingRequest(from: string, to: string, requestId?: string) {
  if (requestId) {
    const snap = await db.collection('friendRequests').doc(requestId).get();
    const d = snap.data();
    return snap.exists && d?.senderId === from && d?.receiverId === to ? { id: snap.id, ...d } : null;
  }
  const snap = await db.collection('friendRequests')
    .where('senderId', '==', from).where('receiverId', '==', to).limit(1).get();
  return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
}

/** A friend share from `from` to `to`: the given one, or else the most recent. */
export async function friendShare(from: string, to: string, shareId?: string) {
  if (shareId) {
    const snap = await db.collection('sharedRecipes').doc(shareId).get();
    const d = snap.data();
    return snap.exists && d?.senderId === from && d?.receiverId === to ? { id: snap.id, ...d } : null;
  }
  const snap = await db.collection('sharedRecipes')
    .where('senderId', '==', from).where('receiverId', '==', to).get();
  const docs = snap.docs.sort((p, q) => (q.data().createdAt?.toMillis?.() ?? 0) - (p.data().createdAt?.toMillis?.() ?? 0));
  return docs[0] ? { id: docs[0].id, ...docs[0].data() } : null;
}

/** Name and photo as stored on the user's own profile. */
export async function publicIdentity(uid: string): Promise<{ name: string | null; photo: string | null }> {
  const d = (await db.collection('users').doc(uid).get()).data();
  return { name: (d?.displayName as string | undefined) ?? null, photo: (d?.photoURL as string | undefined) ?? null };
}

/** Whether `viewer` may read a recipe document, mirroring the Firestore rules. */
export async function canViewRecipe(viewer: string, recipe: FirebaseFirestore.DocumentData): Promise<boolean> {
  if (recipe.userId === viewer) return true;
  if (Array.isArray(recipe.sharedWith) && recipe.sharedWith.includes(viewer)) return true;
  const vis = String(recipe.visibility ?? '').toLowerCase();
  if (vis === 'public') return true;
  if (vis === 'friends') return areFriends(viewer, String(recipe.userId));
  return false;
}
