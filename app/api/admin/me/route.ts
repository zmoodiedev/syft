import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

// Lets the admin pages check, before showing anything, that the viewer is an admin.
export async function GET(request: Request) {
  const gate = await requireAdmin(request);
  if (gate instanceof NextResponse) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
