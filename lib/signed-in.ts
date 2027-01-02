import 'server-only';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/firebase-admin';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The signed-in account's id, or the response to send back when there isn't one. */
export async function signedInUser(request: Request): Promise<string | NextResponse> {
  const user = await tokenOf(request);
  return user ? user.uid : refuse('Unauthorized', 401);
}

/**
 * The same, for anything that reaches other people. The account must have confirmed its email:
 * anyone can sign up with someone else's address, but only its owner can confirm it.
 */
export async function confirmedUser(request: Request): Promise<string | NextResponse> {
  // Also asks Firebase whether the account is still allowed in. A token alone keeps working for up to
  // an hour after someone is suspended.
  const user = await tokenOf(request, true);
  if (!user) return refuse('Unauthorized', 401);
  return user.email_verified ? user.uid : refuse('Confirm your email first. The link is in your inbox.', 403);
}

async function tokenOf(request: Request, checkAccount = false) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return null;
  try {
    return await auth.verifyIdToken(token, checkAccount);
  } catch {
    return null;
  }
}
