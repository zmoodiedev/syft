import { NextResponse } from 'next/server';
import { auth, db } from '@/lib/firebase-admin';

/**
 * Checks the request comes from a signed-in admin (users/{uid}.role == 'admin',
 * which only the server can set). Returns the uid, or a response to send back.
 */
export async function requireAdmin(request: Request): Promise<{ uid: string } | NextResponse> {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let uid: string;
  try {
    uid = (await auth.verifyIdToken(token)).uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await db.collection('users').doc(uid).get();
  if (user.get('role') !== 'admin') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return { uid };
}
