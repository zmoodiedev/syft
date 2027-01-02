import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { Resend } from 'resend';
import { isReportReason, reasonLabel, REPORT_DETAILS_MAX } from '@/app/lib/reports';
import { appOrigin } from '@/lib/email';
import { reportError } from '@/lib/error-log';
import { auth, db } from '@/lib/firebase-admin';
import { hidePhoto } from '@/lib/hidden-photos';
import { photoId } from '@/lib/photos';
import { checkRateLimit, clientIp, reportIpLimit, reportLimit } from '@/lib/rate-limit';
import { canViewRecipe } from '@/lib/relations';
import { loadShare } from '@/lib/sharedRecipe';

export const runtime = 'nodejs';
export const maxDuration = 90; // hiding a photo finishes off in the background

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

interface Target { userId: string; recipeId: string | null; name: string; photoUrl: string | null }

/** What's being reported, if this person can see it. Names and photos come from the database. */
async function findTarget(kind: unknown, id: string, viewer: string | null): Promise<Target | null> {
  if (kind === 'user') {
    const person = viewer ? (await db.collection('users').doc(id).get()).data() : undefined;
    return person ? { userId: id, recipeId: null, name: String(person.displayName ?? ''), photoUrl: person.photoURL ?? null } : null;
  }
  let recipeId = kind === 'recipe' ? id : null;
  if (kind === 'share') recipeId = (await loadShare(id, viewer))?.recipe.id ?? null;
  const recipe = recipeId ? (await db.collection('recipes').doc(recipeId).get()).data() : undefined;
  if (!recipe || (kind === 'recipe' && !(viewer && await canViewRecipe(viewer, recipe)))) return null;
  return { userId: String(recipe.userId), recipeId, name: String(recipe.name ?? ''), photoUrl: recipe.imageUrl ?? null };
}

/**
 * Reports a recipe or a person. People without an account can report what they see through a share
 * link. The person reported is never told.
 */
export async function POST(request: Request) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  let reporter: { uid: string; confirmed: boolean } | null = null;
  if (token) {
    try {
      const user = await auth.verifyIdToken(token);
      reporter = { uid: user.uid, confirmed: !!user.email_verified };
    } catch { return refuse('Unauthorized', 401); }
  }

  const limited = reporter
    ? await checkRateLimit(reportLimit, reporter.uid, 'That’s a lot of reports for one day. Use the contact page if there’s more.')
    : await checkRateLimit(reportIpLimit, clientIp(request), 'That’s a lot of reports. Use the contact page if there’s more.');
  if (limited) return limited;

  try {
    const { kind, id, reason, details } = await request.json().catch(() => ({}));
    if (typeof id !== 'string' || !id || id.includes('/') || !isReportReason(reason)) return refuse('Pick a reason.', 400);

    const target = await findTarget(kind, id, reporter?.uid ?? null);
    if (!target) return refuse('We couldn’t find that. It may already be gone.', 404);
    if (target.userId === reporter?.uid) return refuse('That’s yours. You can edit or delete it yourself.', 400);

    const photoUrl = photoId(target.photoUrl) ? target.photoUrl : null;
    const targetKey = target.recipeId ? `recipe:${target.recipeId}` : `user:${target.userId}`;
    if (reporter) {
      // Tapping twice, or reporting again while we're looking, is still one report.
      const same = await db.collection('reports')
        .where('reporterId', '==', reporter.uid).where('targetKey', '==', targetKey).where('status', '==', 'open').get();
      if (same.docs.some(d => d.data().reason === reason && d.data().photoUrl === photoUrl)) return NextResponse.json({ ok: true });
    }

    const ref = await db.collection('reports').add({
      kind: target.recipeId ? 'recipe' : 'user',
      targetKey,
      targetUserId: target.userId,
      recipeId: target.recipeId,
      name: target.name.slice(0, 200),
      photoUrl,
      reason,
      details: typeof details === 'string' ? details.trim().slice(0, REPORT_DETAILS_MAX) : '',
      reporterId: reporter?.uid ?? null,
      status: 'open',
      createdAt: FieldValue.serverTimestamp(),
    });

    // Anything that might hurt a child comes down first and gets looked at second. Only for people
    // with a confirmed account, so a stranger with a link can't take down everyone's photos.
    let hidden = false;
    if (reason === 'child' && photoUrl && reporter?.confirmed) {
      try {
        await hidePhoto(photoUrl, { by: 'report', why: reason, account: await accountNote(target.userId) });
        hidden = true;
      } catch (err) {
        await reportError('api/reports', err, { context: { step: 'hide photo', report: ref.id } });
      }
    }
    await tellAdmin(reason, hidden);
    return NextResponse.json({ ok: true });
  } catch (error) {
    await reportError('api/reports', error);
    return refuse('That didn’t send. Try again, or use the contact page.', 500);
  }
}

/** Who the account belonged to, kept with the photo in case they delete it before anyone looks. */
async function accountNote(uid: string) {
  const user = await auth.getUser(uid).catch(() => null);
  return { uid, name: user?.displayName ?? null, email: user?.email ?? null, created: user?.metadata.creationTime ?? null };
}

/** An email with no photo, names or details in it, just where to look. */
async function tellAdmin(reason: string, hidden: boolean) {
  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Syft <noreply@syft.cooking>',
      to: 'dev@zachmoodie.com',
      subject: `[Report] ${reasonLabel(reason)}${hidden ? ' (photo hidden)' : ''}`,
      text: `Someone reported something on Syft: ${reasonLabel(reason)}.\n\n${hidden ? 'The photo has been hidden until you look at it.\n\n' : ''}${appOrigin()}/admin/reports`,
    });
    if (error) throw new Error(`Resend: ${error.message}`);
  } catch (err) {
    await reportError('api/reports', err, { context: { step: 'email' } });
  }
}
