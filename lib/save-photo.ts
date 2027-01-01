import 'server-only';
// The only way a photo gets into Syft. Every one is rebuilt, checked by Google's SafeSearch and
// then stored in our Cloudinary account, in that order, so nothing unchecked ever has an address.
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { applicationDefault, getApp } from 'firebase-admin/app';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';
import { reportError } from '@/lib/error-log';
import { photoId } from '@/lib/photos';
import { checkRateLimit, photoDailyLimit } from '@/lib/rate-limit';
import { safeFetch } from '@/lib/safe-fetch';

const MAX_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 1200;
const FORMATS = ['jpeg', 'png', 'webp', 'gif', 'heif'];

/** What to tell people, by what went wrong. Safe to show as is. */
const MESSAGES = {
  blocked: "We can't use that photo. Photos on Syft have to be okay for everyone to see. If we got it wrong, let us know on the contact page.",
  unavailable: "We couldn't check that photo just now. Try again in a few minutes.",
  unreachable: "We couldn't open that picture. Save it to your device and add it from there.",
  unusable: "That isn't a photo we can use. Try a JPEG, PNG or WebP under 15 MB.",
  limit: "That's a lot of photos for one day. Try again tomorrow.",
} as const;
const STATUS = { blocked: 422, unavailable: 503, unreachable: 422, unusable: 400, limit: 429 } as const;

export class PhotoError extends Error {
  readonly status: number;
  constructor(readonly reason: keyof typeof MESSAGES) {
    super(MESSAGES[reason]);
    this.name = 'PhotoError';
    this.status = STATUS[reason];
  }
}

/**
 * Redraws the photo as one flat, still WebP. What gets checked is then exactly what gets stored:
 * no later frames of an animation, no see-through layers, no hidden data, no location.
 */
async function redraw(original: Buffer): Promise<Buffer> {
  try {
    const image = sharp(original, { limitInputPixels: 60_000_000 });
    const { format } = await image.metadata();
    if (!format || !FORMATS.includes(format)) throw new PhotoError('unusable');
    return await image
      .rotate()
      .resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new PhotoError('unusable');
  }
}

const LEVELS = ['UNKNOWN', 'VERY_UNLIKELY', 'UNLIKELY', 'POSSIBLE', 'LIKELY', 'VERY_LIKELY'] as const;
type Level = (typeof LEVELS)[number];
type Ratings = Partial<Record<'adult' | 'violence' | 'racy', Level>>;

// Refused from this level up. Nudity is strict. The other two wait until Google is sure, because
// raw meat can look violent and a beach photo can look racy.
const REFUSE_FROM = { adult: 'LIKELY', violence: 'VERY_LIKELY', racy: 'VERY_LIKELY' } as const;

async function rate(photo: Buffer): Promise<Ratings> {
  // The same Google account Syft uses for Firebase, so there's no extra key to look after.
  const { access_token } = await (getApp().options.credential ?? applicationDefault()).getAccessToken();
  const res = await fetch('https://vision.googleapis.com/v1/images:annotate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [{ image: { content: photo.toString('base64') }, features: [{ type: 'SAFE_SEARCH_DETECTION' }] }],
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await res.json();
  const answer = body.responses?.[0];
  const ratings = answer?.safeSearchAnnotation as Ratings | undefined;
  if (!res.ok || answer?.error || !ratings) {
    throw new Error(`SafeSearch: ${body.error?.message ?? answer?.error?.message ?? `no answer (${res.status})`}`);
  }
  // A rating we can't read is no rating. Better to ask for another try than to let it through.
  for (const kind of Object.keys(REFUSE_FROM) as (keyof Ratings)[]) {
    if (LEVELS.indexOf(ratings[kind]!) < 1) throw new Error(`SafeSearch: no ${kind} rating`);
  }
  return ratings;
}

/** Throws unless the photo is fine to show. If Google can't be reached, nothing gets through. */
async function check(photo: Buffer, uid: string, from: string) {
  let ratings: Ratings;
  try {
    // One more try: an imported recipe would lose its photo over a brief hiccup.
    ratings = await rate(photo).catch(() => rate(photo));
  } catch (err) {
    await reportError('photo-check', err);
    throw new PhotoError('unavailable');
  }
  const why = (Object.keys(REFUSE_FROM) as (keyof Ratings)[])
    .filter(kind => LEVELS.indexOf(ratings[kind]!) >= LEVELS.indexOf(REFUSE_FROM[kind]));
  if (why.length === 0) return;

  // A note of who and why, never the photo.
  await db.collection('photoBlocks')
    .add({ userId: uid, why, from: from.slice(0, 500), createdAt: FieldValue.serverTimestamp() })
    .catch(err => reportError('photo-check', err));
  throw new PhotoError('blocked');
}

async function store(photo: Buffer, uid: string): Promise<string> {
  const data = `data:image/webp;base64,${photo.toString('base64')}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const { secure_url } = await cloudinary.uploader.upload(data, {
        folder: 'syft_recipes',
        resource_type: 'image',
        // Who added it: only photos tagged with your own account are deleted with your things.
        tags: [`uid_${uid}`],
        timeout: 20_000,
      });
      return secure_url;
    } catch (err) {
      if (attempt < 3) { await new Promise(r => setTimeout(r, 500)); continue; }
      await reportError('photo-store', err);
      throw new PhotoError('unavailable');
    }
  }
}

/** Checks and stores a photo. Returns its address, or throws a PhotoError. */
export async function savePhoto(original: Buffer, uid: string, from = 'upload'): Promise<string> {
  if (original.length > MAX_BYTES) throw new PhotoError('unusable');
  const photo = await redraw(original);
  // Each check can cost money, so if the counter is down, photos wait too.
  const limited = await checkRateLimit(photoDailyLimit, uid, undefined, MESSAGES.unavailable);
  if (limited) throw new PhotoError(limited.status === 429 ? 'limit' : 'unavailable');
  await check(photo, uid, from);
  return store(photo, uid);
}

async function download(url: string): Promise<Buffer> {
  try {
    const { response } = await safeFetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
        Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8',
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok || !response.body) throw new Error(`Answered ${response.status}`);
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of response.body as unknown as AsyncIterable<Uint8Array>) {
      size += part.length;
      if (size > MAX_BYTES) throw new Error('Too big');
      parts.push(part);
    }
    return Buffer.concat(parts);
  } catch {
    throw new PhotoError('unreachable');
  }
}

/**
 * Turns any photo address into one of ours. Photos already in Syft were checked on the way in and
 * come back unchanged. Anything else is downloaded, checked and copied, so nobody can swap it later.
 */
export async function savePhotoFromWeb(url: string, uid: string): Promise<string> {
  if (photoId(url)) return url;
  return savePhoto(await download(url), uid, url);
}
