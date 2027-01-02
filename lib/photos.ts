// Server only: removing people's uploaded photos from Cloudinary.
import { v2 as cloudinary } from 'cloudinary';
import { db } from '@/lib/firebase-admin';

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// Where uploads go, now and before the app was called Syft.
const UPLOAD_FOLDERS = /^(syft|whiisk)_recipes\//;

/**
 * The Cloudinary ID of a photo uploaded to Syft, or null for anything else. Recipes imported
 * from other sites can hold links to those sites' own Cloudinary accounts.
 */
export function photoId(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  try {
    const { hostname, pathname } = new URL(url);
    const [, cloud, kind, action, ...rest] = pathname.split('/');
    if (hostname !== 'res.cloudinary.com' || cloud !== process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME) return null;
    if (kind !== 'image' || action !== 'upload') return null;
    if (/^v\d+$/.test(rest[0] ?? '')) rest.shift();
    // IDs don't include the file extension. With it, Cloudinary finds nothing to delete.
    const id = decodeURIComponent(rest.join('/')).replace(/\.[a-z0-9]+$/i, '');
    return UPLOAD_FOLDERS.test(id) ? id : null;
  } catch {
    return null;
  }
}

/**
 * Whether a recipe (say, a friend's saved copy) or a profile still shows the photo. A photo in an open
 * report counts too, or someone could destroy the evidence by deleting it before we look.
 */
export async function inUse(urls: string[]): Promise<boolean> {
  const [recipes, users, reports] = await Promise.all([
    db.collection('recipes').where('imageUrl', 'in', urls).limit(1).get(),
    db.collection('users').where('photoURL', 'in', urls).limit(1).get(),
    db.collection('reports').where('photoUrl', 'in', urls).get(),
  ]);
  return !recipes.empty || !users.empty || reports.docs.some(d => d.data().status === 'open');
}

/**
 * Deletes a person's photos, after the recipes or profile that showed them are gone.
 * Photos that something else still shows, or that someone else uploaded, are kept.
 * Returns how many were deleted. Throws if Cloudinary or Firestore can't be reached.
 */
export async function deletePhotos(urls: unknown[], uid: string): Promise<number> {
  const urlsById = new Map<string, Set<string>>();
  for (const url of urls) {
    const id = photoId(url);
    if (id) urlsById.set(id, (urlsById.get(id) ?? new Set()).add(url as string));
  }

  const ids = [...urlsById.keys()];
  let deleted = 0;
  // Cloudinary takes up to 100 IDs per call.
  for (let i = 0; i < ids.length; i += 100) {
    const { resources } = await cloudinary.api.resources_by_ids(ids.slice(i, i + 100), {
      resource_type: 'image',
      tags: true,
    });
    const ok = await Promise.all(resources.map(async photo => {
      const given = urlsById.get(photo.public_id) ?? new Set<string>();
      const owners = ((photo.tags as string[] | undefined) ?? []).filter(t => t.startsWith('uid_'));
      // Uploads before December 15, 2026 aren't tagged with their owner. For those, only trust the
      // photo's exact address: a reworded one could hide that someone else's recipe uses it.
      const mine = owners.length > 0 ? owners.includes(`uid_${uid}`) : given.has(photo.secure_url);
      if (!mine) return false;
      // Firestore compares with at most 30 values.
      return !(await inUse([...new Set([photo.secure_url, ...given])].slice(0, 30)));
    }));
    const doomed = resources.filter((_, n) => ok[n]).map(photo => photo.public_id);
    if (doomed.length === 0) continue;
    // invalidate: also clear copies held by Cloudinary's delivery network, or the link keeps working.
    await cloudinary.api.delete_resources(doomed, { resource_type: 'image', invalidate: true });
    deleted += doomed.length;
  }
  return deleted;
}
