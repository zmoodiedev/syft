import { NextResponse } from 'next/server';
import { reportError } from '@/lib/error-log';
import { auth } from '@/lib/firebase-admin';
import { checkRateLimit, verifyLimit } from '@/lib/rate-limit';
import { ownActionLink, sendVerificationEmail } from '@/lib/email';

/** Sends the signed-in account a Syft-styled link to confirm its email. */
export async function POST(request: Request) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let uid: string;
  try {
    uid = (await auth.verifyIdToken(token)).uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await auth.getUser(uid);
  if (!user.email) return NextResponse.json({ error: 'This account has no email.' }, { status: 400 });
  if (user.emailVerified) return NextResponse.json({ ok: true, alreadyVerified: true });

  const limited = await checkRateLimit(verifyLimit, uid);
  if (limited) return limited;

  try {
    const firebaseLink = await auth.generateEmailVerificationLink(user.email);
    await sendVerificationEmail(user.email, ownActionLink(firebaseLink, 'verifyEmail'), user.displayName ?? undefined);
    return NextResponse.json({ ok: true });
  } catch (error) {
    await reportError('api/auth/send-verification', error);
    return NextResponse.json({ error: "We couldn't send the email. Try again in a minute." }, { status: 500 });
  }
}
