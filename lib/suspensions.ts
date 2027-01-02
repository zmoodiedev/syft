import 'server-only';
// Suspending an account: they're signed out and can't get back in, and nobody can see them. Nothing is
// deleted. The note lives in `suspensions/{uid}`, which only the server can read or write.
import { FieldValue } from 'firebase-admin/firestore';
import { auth, db } from '@/lib/firebase-admin';
import { eitherBlocked } from '@/lib/blocks';

const suspension = (uid: string) => db.collection('suspensions').doc(uid);

export async function isSuspended(uid: string): Promise<boolean> {
  return (await suspension(uid).get()).exists;
}

export async function suspend(uid: string, by: string): Promise<void> {
  // Friendships are what let people read each other's recipes, so they're set aside until the account
  // comes back. Keep any that an earlier try already set aside.
  const snap = await db.collection('friendships').where('userIds', 'array-contains', uid).get();
  const before = (await suspension(uid).get()).data()?.friendships ?? [];
  await suspension(uid).set({
    by, at: FieldValue.serverTimestamp(),
    friendships: [...before, ...snap.docs.map(d => ({ id: d.id, ...d.data() }))],
  });

  await auth.updateUser(uid, { disabled: true });
  await auth.revokeRefreshTokens(uid);

  const [sent, received] = await Promise.all(['senderId', 'receiverId']
    .map(side => db.collection('friendRequests').where(side, '==', uid).get()));
  const batch = db.batch();
  [...snap.docs, ...sent.docs, ...received.docs].forEach(d => batch.delete(d.ref));
  await batch.commit();
}

/** Lets someone back in, with the friends they had. */
export async function reinstate(uid: string): Promise<void> {
  const note = (await suspension(uid).get()).data();
  await auth.updateUser(uid, { disabled: false });
  for (const { id, ...friendship } of (note?.friendships ?? []) as { id: string; userIds: string[] }[]) {
    const other = friendship.userIds.find(x => x !== uid);
    // They may have blocked each other, or left Syft, in the meantime.
    if (!other || await eitherBlocked(uid, other) || !(await db.collection('users').doc(other).get()).exists) continue;
    await db.collection('friendships').doc(id).set(friendship);
  }
  await suspension(uid).delete();
}
