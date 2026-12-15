import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { auth, db } from '@/lib/firebase-admin';
import { checkRateLimit, signupLimit } from '@/lib/rate-limit';

const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * Emails us when someone signs up. Only for the signed-in account itself, using the details
 * on its profile, and only once per account, so it can't be used to send us spam.
 */
export async function POST(request: Request) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let uid: string;
  let tokenEmail: string | undefined;
  try {
    const decoded = await auth.verifyIdToken(token);
    uid = decoded.uid;
    tokenEmail = decoded.email;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limited = await checkRateLimit(signupLimit, uid);
  if (limited) return limited;

  try {
    // create() fails if the notice already exists, so each account sends at most one email.
    await db.collection('signupNotices').doc(uid).create({ at: new Date() });
  } catch {
    return NextResponse.json({ success: true });
  }

  try {
    const profile = (await db.collection('users').doc(uid).get()).data() ?? {};
    const displayName = typeof profile.displayName === 'string' ? profile.displayName.slice(0, 100) : '';
    const tier = profile.pendingTier === 'Pro' ? 'Pro' : 'Free';
    await resend.emails.send({
      from: 'Syft <noreply@syft.cooking>',
      to: 'dev@zachmoodie.com',
      subject: `New signup: ${displayName || 'Unknown'} (${tier})`,
      text: `New user signed up on Syft.\n\nName: ${displayName || '-'}\nEmail: ${tokenEmail || '-'}\nPlan: ${tier}\nTime: ${new Date().toUTCString()}`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error sending signup notification:', error);
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 });
  }
}
