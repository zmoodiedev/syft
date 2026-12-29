import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';
import { requireAdmin } from '@/lib/admin-auth';
import { reportError } from '@/lib/error-log';
import { HIDDEN_CHECKS_DOC } from '@/lib/hidden-checks';

export const runtime = 'nodejs';

/** Hides a security check on /admin, or shows it again. */
export async function POST(request: Request) {
  const gate = await requireAdmin(request);
  if (gate instanceof NextResponse) return gate;

  const body = await request.json().catch(() => null);
  const { id, hidden, items = [] } = body ?? {};
  const validItems = Array.isArray(items) && items.length <= 1000
    && items.every((i: unknown) => typeof i === 'string' && i.length <= 200);
  if (typeof id !== 'string' || !/^[a-z][a-z-]{0,39}$/.test(id) || typeof hidden !== 'boolean' || !validItems) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  try {
    // mergeFields replaces this check's whole entry, and leaves the others alone.
    await db.doc(HIDDEN_CHECKS_DOC).set(
      { [id]: hidden ? { items, by: gate.uid, at: FieldValue.serverTimestamp() } : FieldValue.delete() },
      hidden ? { mergeFields: [id] } : { merge: true },
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    await reportError('api/admin/hide-check', error);
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 });
  }
}
