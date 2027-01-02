import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { requireAdmin } from '@/lib/admin-auth';
import { reportError } from '@/lib/error-log';
import { auth, db } from '@/lib/firebase-admin';
import { blurredPhoto, clearPhoto, hidePhoto, isHiddenPhoto, restorePhoto } from '@/lib/hidden-photos';
import { deletePhotos } from '@/lib/photos';
import { isSuspended, reinstate, suspend } from '@/lib/suspensions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 90; // hiding a photo finishes off in the background

type Doc = FirebaseFirestore.QueryDocumentSnapshot;
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });
const ms = (v: unknown) => (v as { toMillis?: () => number } | null)?.toMillis?.() ?? null;

/** The words of a recipe, so a report about its text can be judged. */
function wordsOf(recipe: Record<string, unknown> | undefined): string | null {
  if (!recipe) return null;
  const line = (v: unknown) => {
    if (typeof v === 'string') return v;
    const o = (v ?? {}) as Record<string, unknown>;
    return [o.label, o.amount, o.unit, o.item, o.text].filter(x => typeof x === 'string' && x).join(' ');
  };
  return [recipe.ingredients, recipe.instructions]
    .map(l => (Array.isArray(l) ? l.map(line).filter(Boolean).join('\n') : '')).filter(Boolean).join('\n\n').slice(0, 4000) || null;
}

async function describe(d: Doc, person: (id: unknown) => Promise<Person | null>) {
  const r = d.data();
  const photoHidden = r.photoUrl ? await isHiddenPhoto(r.photoUrl) : false;
  const recipe = r.recipeId ? (await db.collection('recipes').doc(r.recipeId).get()).data() : undefined;
  return {
    id: d.id, kind: r.kind, name: r.name, reason: r.reason, details: r.details, status: r.status,
    at: ms(r.createdAt), closedAt: ms(r.closedAt), targetKey: r.targetKey,
    target: await person(r.targetUserId),
    reporter: await person(r.reporterId),
    gone: r.kind === 'recipe' ? !recipe : false,
    words: wordsOf(recipe),
    // Only ever the blurred one. The real photo is a separate request (view-photo).
    photo: r.photoUrl ? { hidden: photoHidden, blurred: blurredPhoto(r.photoUrl, photoHidden) } : null,
  };
}

interface Person { id: string; name: string | null; deleted: boolean; suspended: boolean }

export async function GET(request: Request) {
  const gate = await requireAdmin(request);
  if (gate instanceof NextResponse) return gate;
  try {
    const reports = db.collection('reports');
    const [open, recent, refused, suspended] = await Promise.all([
      reports.where('status', '==', 'open').get(),
      reports.orderBy('createdAt', 'desc').limit(60).get(),
      db.collection('photoBlocks').orderBy('createdAt', 'desc').limit(100).get(),
      db.collection('suspensions').get(),
    ]);

    const people = new Map<string, Promise<Person>>();
    const person = async (id: unknown): Promise<Person | null> => {
      if (typeof id !== 'string' || !id) return null;
      if (!people.has(id)) people.set(id, (async () => {
        const [snap, off] = await Promise.all([db.collection('users').doc(id).get(), isSuspended(id)]);
        return { id, name: snap.data()?.displayName ?? null, deleted: !snap.exists, suspended: off };
      })());
      return people.get(id)!;
    };

    // Children first, then whoever has waited longest.
    const first = (d: Doc) => (d.data().reason === 'child' ? 0 : 1);
    const waiting = open.docs.sort((a, b) => first(a) - first(b) || (ms(a.data().createdAt) ?? 0) - (ms(b.data().createdAt) ?? 0)).slice(0, 100);
    const closed = recent.docs.filter(d => d.data().status !== 'open').slice(0, 20);

    // Refused uploads, one line per person, so someone who keeps trying stands out.
    const tries = new Map<string, { times: number; last: number | null; why: Set<string> }>();
    for (const d of refused.docs) {
      const { userId, why = [], createdAt } = d.data();
      const t = tries.get(userId) ?? { times: 0, last: ms(createdAt), why: new Set<string>() };
      t.times++;
      (why as string[]).forEach(w => t.why.add(w));
      tries.set(userId, t);
    }

    return NextResponse.json({
      open: await Promise.all(waiting.map(d => describe(d, person))),
      openTotal: open.size,
      closed: await Promise.all(closed.map(d => describe(d, person))),
      refused: await Promise.all([...tries].map(async ([id, t]) => ({ who: await person(id), times: t.times, last: t.last, why: [...t.why] }))),
      suspended: await Promise.all(suspended.docs.map(async d => ({ who: await person(d.id), at: ms(d.data().at) }))),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    await reportError('api/admin/reports', error);
    return refuse('Failed to load', 500);
  }
}

/** Acts on a report. Every action is noted in `moderationLog`. */
export async function POST(request: Request) {
  const gate = await requireAdmin(request);
  if (gate instanceof NextResponse) return gate;
  const { action, reportId, userId } = await request.json().catch(() => ({}));

  try {
    const log = (about: Record<string, unknown>) => db.collection('moderationLog')
      .add({ action, by: gate.uid, at: FieldValue.serverTimestamp(), ...about });

    if (action === 'suspend' || action === 'reinstate') {
      if (typeof userId !== 'string' || !userId || userId.includes('/')) return refuse('Who is it?', 400);
      const person = (await db.collection('users').doc(userId).get()).data();
      if (action === 'suspend' && (userId === gate.uid || person?.role === 'admin')) return refuse('You can’t suspend an admin.', 400);
      await log({ userId });
      await (action === 'suspend' ? suspend(userId, gate.uid) : reinstate(userId));
      return NextResponse.json({ ok: true });
    }

    if (typeof reportId !== 'string' || !reportId || reportId.includes('/')) return refuse('Which report?', 400);
    const ref = db.collection('reports').doc(reportId);
    const report = (await ref.get()).data();
    if (!report) return refuse('That report is gone.', 404);

    if (action === 'close') {
      // Everyone who reported the same thing gets the same answer.
      const same = await db.collection('reports').where('targetKey', '==', report.targetKey).where('status', '==', 'open').get();
      await log({ reportId, targetKey: report.targetKey });
      await Promise.all(same.docs.map(d => d.ref.update({ status: 'closed', closedBy: gate.uid, closedAt: FieldValue.serverTimestamp() })));
      // Deleting was on hold while it was open. Finish the job if its owner had removed the photo.
      if (report.photoUrl) await deletePhotos([report.photoUrl], report.targetUserId).catch(err => reportError('api/admin/reports', err));
      return NextResponse.json({ ok: true });
    }

    if (!report.photoUrl) return refuse('There’s no photo on this one.', 400);
    await log({ reportId, photo: report.photoUrl });
    if (action === 'view-photo') return NextResponse.json({ url: await clearPhoto(report.photoUrl) }, { headers: { 'Cache-Control': 'no-store' } });
    if (action === 'hide-photo') {
      const user = await auth.getUser(report.targetUserId).catch(() => null);
      await hidePhoto(report.photoUrl, {
        by: gate.uid, why: report.reason,
        account: { uid: report.targetUserId, name: user?.displayName ?? null, email: user?.email ?? null, created: user?.metadata.creationTime ?? null },
      });
      return NextResponse.json({ ok: true });
    }
    if (action === 'restore-photo') {
      const url = await restorePhoto(report.photoUrl);
      // If its recipe is gone there's nowhere to put it back, so don't leave it lying around.
      if (report.status !== 'open') await deletePhotos([url], report.targetUserId).catch(err => reportError('api/admin/reports', err));
      return NextResponse.json({ ok: true });
    }
    return refuse('Unknown action', 400);
  } catch (error) {
    await reportError('api/admin/reports', error, { context: { action: String(action) } });
    return refuse('That didn’t finish. Try again.', 500);
  }
}
