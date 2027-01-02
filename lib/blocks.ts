import 'server-only';
// Blocking. Each block is `blocks/{blocker}_{blocked}`, which only the server reads and writes, so
// nobody can find out they've been blocked. It works both ways: neither can find, ask or see the other.
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';

const blocks = () => db.collection('blocks');

export async function hasBlocked(blocker: string, blocked: string): Promise<boolean> {
  return (await blocks().doc(`${blocker}_${blocked}`).get()).exists;
}

export async function eitherBlocked(a: string, b: string): Promise<boolean> {
  return (await Promise.all([hasBlocked(a, b), hasBlocked(b, a)])).some(Boolean);
}

/** Who this person has blocked. */
export async function blockedBy(uid: string): Promise<string[]> {
  const snap = await blocks().where('blockerId', '==', uid).get();
  return snap.docs.map(d => String(d.data().blockedId));
}

/** Everyone this person has blocked, or who has blocked them. */
export async function blockedEitherWay(uid: string): Promise<Set<string>> {
  const [mine, theirs] = await Promise.all([blockedBy(uid), blocks().where('blockedId', '==', uid).get()]);
  return new Set([...mine, ...theirs.docs.map(d => String(d.data().blockerId))]);
}

/**
 * Blocks someone. The friendship ends, which is what stops both reading each other's recipes, and
 * requests, recipes sent and notifications between the two go too.
 */
export async function block(uid: string, other: string): Promise<void> {
  // First, so nothing new can start between them while the rest is cleared.
  await blocks().doc(`${uid}_${other}`).set({ blockerId: uid, blockedId: other, createdAt: FieldValue.serverTimestamp() });

  const between = (name: string, from: string, to: string) => [[uid, other], [other, uid]]
    .map(([a, b]) => db.collection(name).where(from, '==', a).where(to, '==', b).get());
  const found = await Promise.all([
    ...between('friendRequests', 'senderId', 'receiverId'),
    ...between('sharedRecipes', 'senderId', 'receiverId'),
    ...between('notifications', 'fromUserId', 'userId'),
  ]);
  const refs = [
    ...[`${uid}_${other}`, `${other}_${uid}`].map(id => db.collection('friendships').doc(id)),
    ...found.flatMap(s => s.docs.map(d => d.ref)),
  ];
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    refs.slice(i, i + 400).forEach(r => batch.delete(r));
    await batch.commit();
  }
}

/** Unblocks someone. They don't become friends again by themselves. */
export async function unblock(uid: string, other: string): Promise<void> {
  await blocks().doc(`${uid}_${other}`).delete();
}
