import 'server-only';
import { createHash } from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { db } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';

/**
 * Notifications for the Android app, through Firebase Cloud Messaging. (Browsers use web push,
 * see /api/push/send.) Each phone is a document in `pushDevices`, which only the server can read.
 * It's keyed by its token, so a phone belongs to whoever signed in on it last, never to two people.
 */
const devices = () => db.collection('pushDevices');
const deviceRef = (token: string) => devices().doc(createHash('sha256').update(token).digest('hex'));

export async function saveDevice(uid: string, token: string): Promise<void> {
  await deviceRef(token).set({ uid, token, updatedAt: FieldValue.serverTimestamp() });
}

/** Forgets a phone, if it's still this person's. */
export async function removeDevice(uid: string, token: string): Promise<void> {
  const ref = deviceRef(token);
  if ((await ref.get()).get('uid') === uid) await ref.delete();
}

export async function removeAllDevices(uid: string): Promise<void> {
  const snap = await devices().where('uid', '==', uid).get();
  await Promise.all(snap.docs.map(d => d.ref.delete()));
}

/** Sends to every phone someone has the app on. Never throws. */
export async function sendToApp(uid: string, message: { title: string; body: string; url: string }): Promise<void> {
  // Staging and local development share the live database, so a test there would reach real phones.
  if (process.env.VERCEL_ENV !== 'production') return;
  try {
    const snap = await devices().where('uid', '==', uid).limit(20).get();
    if (snap.empty) return;
    const { responses } = await getMessaging().sendEachForMulticast({
      tokens: snap.docs.map(d => d.get('token') as string),
      notification: { title: message.title, body: message.body },
      // MainActivity opens this page when the notification is tapped.
      data: { syft_path: message.url },
      android: { priority: 'high' },
    });
    await Promise.all(responses.map(async (r, i) => {
      if (r.success) return;
      // The app was uninstalled, or the phone has a new token.
      if (r.error?.code === 'messaging/registration-token-not-registered') await snap.docs[i].ref.delete();
      else await reportError('app-push', r.error);
    }));
  } catch (error) {
    await reportError('app-push', error);
  }
}
