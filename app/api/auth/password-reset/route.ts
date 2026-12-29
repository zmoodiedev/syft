import { NextResponse } from 'next/server';
import { auth } from '@/lib/firebase-admin';
import { checkRateLimit, clientIp, resetIpLimit, resetToLimit } from '@/lib/rate-limit';
import { ownActionLink, sendPasswordResetEmail } from '@/lib/email';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sends a Syft-styled password reset email. Always answers the same way when the address is
 * well formed, so it can't be used to find out who has an account.
 */
export async function POST(request: Request) {
  const limited = await checkRateLimit(resetIpLimit, clientIp(request));
  if (limited) return limited;

  let email = '';
  try {
    const body = await request.json();
    email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  } catch {}
  if (!EMAIL.test(email) || email.length > 254) {
    return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  }

  const perAddress = await checkRateLimit(resetToLimit, email);
  if (perAddress) return NextResponse.json({ ok: true });

  try {
    const firebaseLink = await auth.generatePasswordResetLink(email);
    await sendPasswordResetEmail(email, ownActionLink(firebaseLink, 'resetPassword'));
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== 'auth/user-not-found' && code !== 'auth/email-not-found') {
      console.error('Password reset email failed:', error);
      return NextResponse.json({ error: "We couldn't send the email. Try again in a minute." }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}
