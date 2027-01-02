import 'server-only';
// Taking a photo down without destroying it. The original is locked in Cloudinary, where only the
// server can open it, and every place that showed it is emptied. Photos that may be illegal have to be
// kept for the police, so nothing here erases one that stays hidden.
import { after } from 'next/server';
import { dangerouslyDeleteBySrcImage } from '@vercel/functions';
import { v2 as cloudinary } from 'cloudinary';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';
import { photoId } from '@/lib/photos';

/** Everywhere a photo's address is stored. */
const PLACES = [
  ['recipes', 'imageUrl'], ['users', 'photoURL'], ['sharedRecipes', 'recipeImageUrl'],
  ['notifications', 'fromUserPhoto'], ['friendRequests', 'senderPhotoURL'], ['friendRequests', 'receiverPhotoURL'],
] as const;

interface Place { collection: string; id: string; field: string }
interface HiddenPhoto { publicId: string; format: string; url: string; places: Place[]; tags: string[] }

const record = (publicId: string) => db.collection('hiddenPhotos').doc(publicId.replace(/\//g, '~'));

/** Clears the resized copies Vercel keeps, which would otherwise stay open for 30 days. */
async function clearCopies(url: string) {
  const clear = () => dangerouslyDeleteBySrcImage(url).catch(err => reportError('hidden-photos', err));
  await clear();
  // Cloudinary's network can keep serving the old address for a moment, and a visit in that time
  // would make Vercel save it again. So clear it once more after it has settled.
  after(async () => { await new Promise(r => setTimeout(r, 45_000)); await clear(); });
}

/** Hides a photo everywhere. Safe to run again if it stopped halfway. */
export async function hidePhoto(url: string, note: { by: string; why: string; account?: Record<string, unknown> }): Promise<void> {
  const publicId = photoId(url);
  if (!publicId) throw new Error('Not a photo stored by Syft');

  const before = (await record(publicId).get()).data() as HiddenPhoto | undefined;
  const places: Place[] = [...(before?.places ?? [])];
  for (const [collection, field] of PLACES) {
    const snap = await db.collection(collection).where(field, '==', url).get();
    for (const d of snap.docs) {
      if (!places.some(p => p.collection === collection && p.id === d.id && p.field === field)) places.push({ collection, id: d.id, field });
    }
  }
  // Written first, so a photo can't end up locked with no note of where it was or why.
  await record(publicId).set({ ...before, ...note, publicId, url, places, at: FieldValue.serverTimestamp() });

  // Lock the file before tidying up: this is the part that matters most.
  let file: { format: string; tags?: string[] };
  try {
    file = await cloudinary.uploader.rename(publicId, publicId, { type: 'upload', to_type: 'authenticated', invalidate: true });
  } catch (err) {
    // Already locked by an earlier try? Anything else is a real failure.
    file = await cloudinary.api.resource(publicId, { type: 'authenticated', tags: true }).catch(() => { throw err; });
  }
  await record(publicId).update({ format: file.format, tags: file.tags ?? [] });
  await Promise.all(places.map(p => db.collection(p.collection).doc(p.id).update({ [p.field]: null }).catch(() => { /* deleted since */ })));
  await clearCopies(url);
}

/**
 * Puts a hidden photo back where it was, unless something else is there now. It comes back as a fresh
 * copy with a new address, because the old one can stay "not found" for a while.
 */
export async function restorePhoto(url: string): Promise<string> {
  const publicId = photoId(url);
  const hidden = publicId && (await record(publicId).get()).data() as HiddenPhoto | undefined;
  if (!publicId || !hidden) throw new Error('That photo isn’t hidden');

  const { secure_url } = await cloudinary.uploader.upload(openFor(hidden, 120), {
    folder: 'syft_recipes', resource_type: 'image', tags: hidden.tags ?? [],
  });
  await Promise.all(hidden.places.map(async p => {
    const ref = db.collection(p.collection).doc(p.id);
    const now = await ref.get();
    if (now.exists && !now.data()?.[p.field]) await ref.update({ [p.field]: secure_url });
  }));
  const reports = await db.collection('reports').where('photoUrl', '==', url).get();
  await Promise.all(reports.docs.map(d => d.ref.update({ photoUrl: secure_url })));
  await record(publicId).delete();
  await cloudinary.uploader.destroy(publicId, { type: 'authenticated', invalidate: true });
  return secure_url;
}

const openFor = (photo: Pick<HiddenPhoto, 'publicId' | 'format'>, seconds: number) =>
  cloudinary.utils.private_download_url(photo.publicId, photo.format || 'webp', {
    type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + seconds,
  });

export async function isHiddenPhoto(url: string): Promise<boolean> {
  const publicId = photoId(url);
  return !!publicId && (await record(publicId).get()).exists;
}

/** A small, heavily blurred version, so an admin can handle a report without seeing the photo. */
export function blurredPhoto(url: string, hidden: boolean): string | null {
  const publicId = photoId(url);
  if (!publicId) return null;
  return cloudinary.url(publicId, {
    secure: true,
    ...(hidden && { type: 'authenticated', sign_url: true }),
    transformation: [{ width: 24, crop: 'scale' }, { width: 320, height: 240, crop: 'fill', effect: 'blur:2000' }],
  });
}

/** The real photo, for an admin who asked to see it. For a hidden one the address lasts five minutes. */
export async function clearPhoto(url: string): Promise<string | null> {
  const publicId = photoId(url);
  if (!publicId) return null;
  const hidden = (await record(publicId).get()).data() as HiddenPhoto | undefined;
  return hidden ? openFor(hidden, 300) : url;
}
