import { NextResponse } from 'next/server';
import { auth } from '@/lib/firebase-admin';
import { loadShare } from '@/lib/sharedRecipe';

export const runtime = 'nodejs';

/** Reads a shared recipe. Link shares are public; friend shares need the sender's or recipient's token. */
export async function GET(request: Request, { params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;

  let viewerId: string | null = null;
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (token) {
    try { viewerId = (await auth.verifyIdToken(token)).uid; } catch { /* treat as signed out */ }
  }

  try {
    const view = await loadShare(shareId, viewerId);
    if (!view) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(view, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error loading share:', error);
    return NextResponse.json({ error: 'Failed to load' }, { status: 500 });
  }
}
